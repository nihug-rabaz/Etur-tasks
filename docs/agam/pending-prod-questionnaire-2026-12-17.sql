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

-- 15/16 (officers team, 2026-12-20): service track, and for הסדר / שילובים the active-service and של״ת dates.
-- Section 4 "שירות" renumbered so the new questions sit right after יחידה.
update agam_questionnaire_questions set sort_order = 1  where question_type = 'pre_screening' and field_key = 'command';
update agam_questionnaire_questions set sort_order = 2  where question_type = 'pre_screening' and field_key = 'unit';
update agam_questionnaire_questions set sort_order = 6  where question_type = 'pre_screening' and field_key = 'religious_officer_logistics';
update agam_questionnaire_questions set sort_order = 7  where question_type = 'pre_screening' and field_key = 'direct_commander_name';
update agam_questionnaire_questions set sort_order = 8  where question_type = 'pre_screening' and field_key = 'direct_commander_phone';
update agam_questionnaire_questions set sort_order = 9  where question_type = 'pre_screening' and field_key = 'position';
update agam_questionnaire_questions set sort_order = 10 where question_type = 'pre_screening' and field_key = 'how_got_role';
update agam_questionnaire_questions set sort_order = 20 where question_type = 'pre_screening' and field_key = 'commander_name';
update agam_questionnaire_questions set sort_order = 21 where question_type = 'pre_screening' and field_key = 'direct_commander_role';
insert into agam_questionnaire_questions (question_type, section_number, section_name, question_text, field_key, field_type, options, is_required, sort_order, is_active, is_staff_only)
select 'pre_screening', 4, 'שירות', 'לאיזה מסלול שירות התגייסת?', 'service_track', 'select',
       '["מסלול רגיל","בני״ש 24 שילובים","גבוהות ציוניות","ישיבות הסדר","ישיבת הקיבוץ הדתי","מח״ל הסדר","שש הסדר"]', true, 3, true, false
where not exists (select 1 from agam_questionnaire_questions where question_type = 'pre_screening' and field_key = 'service_track');
insert into agam_questionnaire_questions (question_type, section_number, section_name, question_text, field_key, field_type, is_required, condition_field, condition_operator, condition_value, sort_order, is_active, is_staff_only)
select 'pre_screening', 4, 'שירות', 'תאריך כניסה לשירות פעיל', 'active_service_start', 'date', true,
       'service_track', 'eq', 'בני״ש 24 שילובים|ישיבות הסדר|ישיבת הקיבוץ הדתי|מח״ל הסדר|שש הסדר', 4, true, false
where not exists (select 1 from agam_questionnaire_questions where question_type = 'pre_screening' and field_key = 'active_service_start');
insert into agam_questionnaire_questions (question_type, section_number, section_name, question_text, field_key, field_type, is_required, condition_field, condition_operator, condition_value, sort_order, is_active, is_staff_only)
select 'pre_screening', 4, 'שירות', 'תאריך חזרה לשל״ת', 'shalat_return_date', 'date', true,
       'service_track', 'eq', 'בני״ש 24 שילובים|ישיבות הסדר|ישיבת הקיבוץ הדתי|מח״ל הסדר|שש הסדר', 5, true, false
where not exists (select 1 from agam_questionnaire_questions where question_type = 'pre_screening' and field_key = 'shalat_return_date');

-- Yair 2026-12-21: הסדר / שילובים give active-service + של״ת dates, so they are not asked enlistment / release again.
update agam_questionnaire_questions
   set condition_field = 'service_track', condition_operator = 'neq',
       condition_value = 'בני״ש 24 שילובים|ישיבות הסדר|ישיבת הקיבוץ הדתי|מח״ל הסדר|שש הסדר'
 where question_type = 'pre_screening' and field_key in ('enlistment_date', 'release_date');
