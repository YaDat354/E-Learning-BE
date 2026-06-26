const express = require('express');
const meController = require('../../controllers/me.controller');
const discussionController = require('../../controllers/discussion.controller');
const quizController = require('../../controllers/quiz.controller');
const meetingNotificationController = require('../../controllers/meeting-notification.controller');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/role.middleware');
const roles = require('../../constants/roles');
const { validateSubmitAssignment, validateGradeSubmission, validateLessonIdParam } = require('../../validations/validators');

const router = express.Router();

// All /me routes require authentication
router.use(authenticate);

// GET /me/courses — list enrolled courses
router.get('/courses', meController.getMyCourses);

// GET /me/teaching-courses — list courses owned by current teacher
router.get('/teaching-courses', meController.getMyTeachingCourses);

// GET /me/teaching-assignments/overview — teacher dashboard aggregate
router.get('/teaching-assignments/overview', meController.getTeachingAssignmentsOverview);

// GET /me/dashboard/student — student dashboard media and highlights
router.get('/dashboard/student', meController.getStudentDashboard);

// GET /me/dashboard/teacher — teacher dashboard media and highlights
router.get('/dashboard/teacher', meController.getTeacherDashboard);

// GET /me/discussion-notifications — unread lesson discussion notifications
router.get('/discussion-notifications', discussionController.getDiscussionNotifications);

// GET /me/meeting-notifications — student meeting notifications (FE alias)
router.get('/meeting-notifications', authorizeRoles(roles.STUDENT), meetingNotificationController.getMeetingNotifications);

// GET /me/continue-learning?limit=3 — last active lessons per course
router.get('/continue-learning', meController.getContinueLearning);

// GET /me/quiz-results — student's quiz results
router.get('/quiz-results', authorizeRoles(roles.STUDENT), quizController.getMyResults);

// PATCH /me/lessons/:lessonId/progress — update lesson video position / completion
router.patch('/lessons/:lessonId/progress', meController.updateLessonProgress);

// Student submit assignment for a lesson
router.post(
	'/lessons/:lessonId/assignments/submit',
	authorizeRoles(roles.STUDENT),
	validateLessonIdParam,
	validateSubmitAssignment,
	meController.submitAssignmentByLesson
);

// Stable FE endpoint: submit assignment by lesson
router.post(
  '/lessons/:lessonId/assignments/submissions',
  authorizeRoles(roles.STUDENT),
	validateLessonIdParam,
  validateSubmitAssignment,
  meController.submitAssignmentByLesson
);

// Student submit assignment by assignmentId (official endpoint)
router.post(
  '/assignments/:assignmentId/submit',
  authorizeRoles(roles.STUDENT),
  validateSubmitAssignment,
  meController.submitAssignmentById
);

// Stable FE endpoint: submit assignment by assignmentId
router.post(
	'/assignments/:assignmentId/submissions',
	authorizeRoles(roles.STUDENT),
	validateSubmitAssignment,
	meController.submitAssignmentById
);

// Teacher: view submissions for an assignment
router.get(
	'/assignments/:assignmentId/submissions',
	authorizeRoles(roles.TEACHER, roles.ADMIN),
	meController.getAssignmentSubmissions
);

// Teacher: grade a submission
router.patch(
	'/assignments/:assignmentId/submissions/:submissionId/grade',
	authorizeRoles(roles.TEACHER, roles.ADMIN),
	validateGradeSubmission,
	meController.gradeAssignmentSubmission
);

module.exports = router;
