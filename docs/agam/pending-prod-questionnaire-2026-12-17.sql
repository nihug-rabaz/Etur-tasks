-- 14: marriage plans only for single / divorced
update agam_questionnaire_questions
   set condition_field = 'marital_status', condition_operator = 'eq', condition_value = 'רווק/ה|גרוש/ה'
 where question_type = 'pre_screening' and field_key = 'marriage_plans';
-- 17: assignment limit as yes/no (+ details when yes) for everyone; the old ת״ש-only free-text question is retired
update agam_questionnaire_questions set is_active = false
 where question_type = 'pre_screening' and field_key = 'tash_assignment_limits';
insert into agam_questionnaire_questions (question_type, section_number, section_name, question_text, field_key, field_type, options, is_required, sort_order, is_active, is_staff_only)
select 'pre_screening', 7, 'התניות', 'האם יש לך מגבלת שיבוץ? (למשל מרחק מסוים מבית חולים וכדומה)', 'assignment_limit', 'select', '["כן","לא"]', true, 9, true, false
where not exists (select 1 from agam_questionnaire_questions where question_type = 'pre_screening' and field_key = 'assignment_limit');
insert into agam_questionnaire_questions (question_type, section_number, section_name, question_text, field_key, field_type, is_required, condition_field, condition_operator, condition_value, sort_order, is_active, is_staff_only)
select 'pre_screening', 7, 'התניות', 'פרט את מגבלת השיבוץ', 'assignment_limit_details', 'textarea', true, 'assignment_limit', 'eq', 'כן', 9, true, false
where not exists (select 1 from agam_questionnaire_questions where question_type = 'pre_screening' and field_key = 'assignment_limit_details');
update agam_questionnaire_questions set sort_order = 10 where question_type = 'pre_screening' and field_key = 'assignment_limit_details';
update agam_questionnaire_questions set sort_order = 11 where question_type = 'pre_screening' and field_key = 'additional_limitations';
update agam_questionnaire_questions set sort_order = 12 where question_type = 'pre_screening' and field_key = 'additional_notes';
