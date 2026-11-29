-- Refinements to pre-screening questionnaire:
-- 1. Update wording of was_guide and post_high_school_role.
-- 2. Move position to section 4 (שירות) right before how_got_role.
-- 3. Change medical_profile to select with profile options.
-- 4. Add is_volunteer (after medical_profile) and two open-ended questions at the end of section 7 (התניות).

update public.agam_questionnaire_questions
set question_text = 'האם היית מדריך בתנועת נוער?',
    updated_at = now()
where question_type = 'pre_screening'
  and field_key = 'was_guide';

update public.agam_questionnaire_questions
set question_text = 'האם עשית מסגרת לפני הצבא? (ישיבה, מכינה וכולי)',
    updated_at = now()
where question_type = 'pre_screening'
  and field_key = 'post_high_school_role';

update public.agam_questionnaire_questions
set section_number = 4,
    section_name = 'שירות',
    question_text = 'מה התפקיד שלך?',
    sort_order = 6,
    updated_at = now()
where question_type = 'pre_screening'
  and field_key = 'position';

update public.agam_questionnaire_questions
set sort_order = 7,
    updated_at = now()
where question_type = 'pre_screening'
  and field_key = 'how_got_role';

update public.agam_questionnaire_questions
set field_type = 'select',
    options = '["97","82","72","64","45","21"]',
    updated_at = now()
where question_type = 'pre_screening'
  and field_key = 'medical_profile';

insert into public.agam_questionnaire_questions (
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
select v.question_type, v.section_number, v.section_name, v.question_text, v.field_key, v.field_type,
       v.options, v.is_required, v.condition_field, v.condition_operator, v.condition_value, v.sort_order, v.is_active
from (values
  ('pre_screening', 7, 'התניות', 'האם אתה מתנדב?', 'is_volunteer', 'select', '["כן","לא"]', true, null::text, null::text, null::text, 1, true),
  ('pre_screening', 7, 'התניות', 'האם יש עוד דברים שעלולים להגביל אותך בתור קצין? (שיבוץ, רפואי, ת״ש וכדומה)', 'additional_limitations', 'textarea', null::text, false, null::text, null::text, null::text, 10, true),
  ('pre_screening', 7, 'התניות', 'יש עוד משהו שתרצה להוסיף?', 'additional_notes', 'textarea', null::text, false, null::text, null::text, null::text, 11, true)
) as v(
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
where not exists (
  select 1 from public.agam_questionnaire_questions q
  where q.question_type = 'pre_screening' and q.field_key = v.field_key
);
