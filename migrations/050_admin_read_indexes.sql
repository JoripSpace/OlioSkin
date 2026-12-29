-- Index existing rows only. Keep all existing keys, constraints and application data.
CREATE INDEX IF NOT EXISTS idx_orders_admin_recent ON orders(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_status_order ON refunds(status,order_id);
CREATE INDEX IF NOT EXISTS idx_booking_pending_expiry ON orders(reservation_expires_at,id) WHERE workflow_status='pending_payment';
CREATE INDEX IF NOT EXISTS idx_access_enrollment_period ON course_access_grants(enrollment_id,status,starts_at,expires_at);
CREATE INDEX IF NOT EXISTS idx_enrollments_recent ON enrollments(enrolled_at DESC,id);
CREATE INDEX IF NOT EXISTS idx_attempts_enrollment_activity ON lesson_assessment_attempts(enrollment_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_admin_recent ON posts(updated_at DESC,id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_admin_recent ON users(created_at DESC,id);
