-- Day-selection interview questionnaire:
-- Section 1: שאלות על התפקיד (5 questions)
-- Section 2: שאלות אישיות (9 questions)
-- Deactivate legacy placeholder interview questions instead of deleting them so old interviews retain labels.

update public.agam_questionnaire_questions
set is_active = false,
    updated_at = now()
where question_type = 'interview'
  and field_key not in (
    'role_likes',
    'role_hard',
    'role_success',
    'role_challenge',
    'role_uncomfortable',
    'high_school_experience',
    'remove_school_subject',
    'add_school_subject',
    'organized_something',
    'led_others',
    'public_speaking',
    'military_career',
    'military_career_pros_cons',
    'interviewee_free_notes'
  );

insert into public.agam_questionnaire_questions (
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
select v.question_type, v.section_number, v.section_name, v.question_text, v.field_key, v.field_type,
       v.options, v.is_required, v.condition_field, v.condition_operator, v.condition_value, v.sort_order, v.is_active
from (values
  ('interview', 1, 'שאלות על התפקיד', 'מה אתה אוהב בתפקיד שלך בצבא?', 'role_likes', 'textarea', null::text, false, null::text, null::text, null::text, 1, true),
  ('interview', 1, 'שאלות על התפקיד', 'מה קשה לך בתפקיד?', 'role_hard', 'textarea', null, false, null, null, null, 2, true),
  ('interview', 1, 'שאלות על התפקיד', 'ספר על הצלחה שהייתה לך בתפקיד', 'role_success', 'textarea', null, false, null, null, null, 3, true),
  ('interview', 1, 'שאלות על התפקיד', 'ספר על אתגר שהיה לך בתפקיד ואיך התמודדת איתו', 'role_challenge', 'textarea', null, false, null, null, null, 4, true),
  ('interview', 1, 'שאלות על התפקיד', 'האם יש משהו בתפקיד שאתה חש עמו שלא בנוח?', 'role_uncomfortable', 'textarea', null, false, null, null, null, 5, true),
  ('interview', 2, 'שאלות אישיות', 'חוויה חיובית/שלילית מהתיכון', 'high_school_experience', 'textarea', null, false, null, null, null, 1, true),
  ('interview', 2, 'שאלות אישיות', 'איזה מקצוע היית מוציא ממערכת השעות?', 'remove_school_subject', 'textarea', null, false, null, null, null, 2, true),
  ('interview', 2, 'שאלות אישיות', 'איזה מקצוע היית מוסיף למערכת השעות?', 'add_school_subject', 'textarea', null, false, null, null, null, 3, true),
  ('interview', 2, 'שאלות אישיות', 'האם יצא לך לארגן משהו בצבא או באזרחות?', 'organized_something', 'textarea', null, false, null, null, null, 4, true),
  ('interview', 2, 'שאלות אישיות', 'האם יצא לך לפקד / לנהל / להפעיל אחרים?', 'led_others', 'textarea', null, false, null, null, null, 5, true),
  ('interview', 2, 'שאלות אישיות', 'האם יצא לך לעמוד מול קהל או להעביר שיעורים? איך היה?', 'public_speaking', 'textarea', null, false, null, null, null, 6, true),
  ('interview', 2, 'שאלות אישיות', 'האם אתה רואה את עצמך מפתח קריירה צבאית?', 'military_career', 'textarea', null, false, null, null, null, 7, true),
  ('interview', 2, 'שאלות אישיות', 'מה יכול להיות חיובי בקריירה צבאית ומה פחות?', 'military_career_pros_cons', 'textarea', null, false, null, null, null, 8, true),
  ('interview', 2, 'שאלות אישיות', 'התייחסות חופשית של המרואיין:', 'interviewee_free_notes', 'textarea', null, false, null, null, null, 9, true)
) as v(
  question_type, section_number, section_name, question_text, field_key, field_type,
  options, is_required, condition_field, condition_operator, condition_value, sort_order, is_active
)
where not exists (
  select 1 from public.agam_questionnaire_questions q
  where q.question_type = 'interview' and q.field_key = v.field_key
);
