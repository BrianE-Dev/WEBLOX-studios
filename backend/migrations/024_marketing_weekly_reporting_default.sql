UPDATE marketing_settings
SET setting_value = '"daily_and_weekly"'::jsonb
WHERE setting_key = 'reporting_period'
  AND setting_value = '"daily"'::jsonb
  AND NOT EXISTS (
    SELECT 1
    FROM marketing_audit_log
    WHERE action = 'settings_updated'
      AND details #>> '{current,reporting_period}' = 'daily'
  );
