UPDATE marketing_settings
SET setting_value = '{"inApp":true,"email":false,"reportReminders":true,"followupReminders":true,"weeklyReportReminders":true,"financialUpdates":true,"performanceAlerts":true}'::jsonb || setting_value
WHERE setting_key = 'notification_preferences';

INSERT INTO marketing_settings(setting_key,setting_value)
VALUES('weekly_report_deadline','"18:00"'::jsonb)
ON CONFLICT(setting_key) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS marketing_notifications_scheduled_reminder_unique_idx
  ON marketing_notifications(recipient_id,kind,entity_id)
  WHERE kind IN ('followup_approaching','followup_overdue','weekly_report_deadline','departmental_performance_alert');
