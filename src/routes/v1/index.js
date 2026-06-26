const express = require('express');

const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const courseRoutes = require('./course.routes');
const enrollmentRoutes = require('./enrollment.routes');
const submissionRoutes = require('./submission.routes');
const quizResultRoutes = require('./quiz-result.routes');
const notificationRoutes = require('./notification.routes');
const meetingNotificationRoutes = require('./meeting-notification.routes');
const learningLogRoutes = require('./learning-log.routes');
const meRoutes = require('./me.routes');
const lessonStandaloneRoutes = require('./lesson-standalone.routes');
const assignmentStandaloneRoutes = require('./assignment-standalone.routes');
const adminRoutes = require('./admin.routes');
const paymentRoutes = require('./payment.routes');
const chatbotRoutes = require('./chatbot.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/courses', courseRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/submissions', submissionRoutes);
router.use('/quiz-results', quizResultRoutes);
router.use('/notifications', notificationRoutes);
router.use('/meetings/notifications', meetingNotificationRoutes);
router.use('/learning-logs', learningLogRoutes);
router.use('/me', meRoutes);
router.use('/lessons', lessonStandaloneRoutes);
router.use('/assignments', assignmentStandaloneRoutes);
router.use('/admin', adminRoutes);
router.use('/payments', paymentRoutes);
router.use('/chatbot', chatbotRoutes);
router.use('/ai', chatbotRoutes);
router.use('/assistant', chatbotRoutes);

module.exports = router;
