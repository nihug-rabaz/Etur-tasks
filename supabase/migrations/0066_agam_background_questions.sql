-- Background questions for the pre-screening questionnaire.
-- Shift existing sections so the new ones sit in reading order:
-- 1 פרטים אישיים, 2 משפחה ומגורים, 3 השכלה, 4 שירות, 5 פרטי קשר, 6 כנס, 7 התניות.

do $$
begin
  if not exists (
    select 1 from public.agam_questionnaire_questions
    where question_type = 'pre_screening' and field_key = 'residence'
  ) then
    update public.agam_questionnaire_questions
    set section_number = case section_number
          when 2 then 4
          when 3 then 5
          when 4 then 6
          when 5 then 7
          else section_number
        end,
        updated_at = now()
    where question_type = 'pre_screening'
      and section_number in (2, 3, 4, 5);
  end if;
end $$;

insert into public.agam_questionnaire_questions (
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
select v.question_type, v.section_number, v.section_name, v.question_text, v.field_key, v.field_type,
       v.options, v.is_required, v.condition_field, v.condition_operator, v.condition_value, v.sort_order, v.is_active
from (values
  ('pre_screening', 2, 'משפחה ומגורים', 'מקום מגורים', 'residence', 'text', null::text, true, null::text, null::text, null::text, 1, true),
  ('pre_screening', 2, 'משפחה ומגורים', 'עם מי מתגורר', 'lives_with', 'text', null, true, null, null, null, 2, true),
  ('pre_screening', 2, 'משפחה ומגורים', 'מצב משפחתי', 'marital_status', 'select', '["רווק/ה","נשוי/אה","מאורס/ת","גרוש/ה"]', true, null, null, null, 3, true),
  ('pre_screening', 2, 'משפחה ומגורים', 'האם אתה מתכוון להתחתן בשנה הקרובה?', 'marriage_plans', 'select', '["כן","לא"]', true, null, null, null, 4, true),
  ('pre_screening', 2, 'משפחה ומגורים', 'מצב משפחתי של ההורים', 'parents_marital_status', 'select', '["נשואים","גרושים","פרודים","הורה יחיד","אחר"]', true, null, null, null, 5, true),
  ('pre_screening', 2, 'משפחה ומגורים', 'היכן אתה ממוקם בין האחים במשפחה?', 'sibling_position', 'text', null, true, null, null, null, 6, true),
  ('pre_screening', 3, 'השכלה', 'באיזה תיכון למדת?', 'high_school', 'text', null, true, null, null, null, 1, true),
  ('pre_screening', 3, 'השכלה', 'האם היית מדריך?', 'was_guide', 'select', '["כן","לא"]', true, null, null, null, 2, true),
  ('pre_screening', 3, 'השכלה', 'אם לא, למה?', 'guide_why_not', 'textarea', null, true, 'was_guide', 'eq', 'לא', 3, true),
  ('pre_screening', 3, 'השכלה', 'אחרי התיכון, לאיזה תפקיד בצבא הלכת?', 'post_high_school_role', 'text', null, true, null, null, null, 4, true),
  ('pre_screening', 5, 'פרטי קשר ותפקיד', 'איך הגעת לתפקיד זה?', 'how_got_role', 'textarea', null, true, null, null, null, 4, true),
  ('pre_screening', 7, 'התניות', 'פרופיל רפואי', 'medical_profile', 'number', null, true, null, null, null, 0, true)
) as v(
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
where not exists (
  select 1 from public.agam_questionnaire_questions q
  where q.question_type = 'pre_screening' and q.field_key = v.field_key
);
