const express = require('express');

const assignmentController = require('../../controllers/assignment.controller');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/role.middleware');
const roles = require('../../constants/roles');
const { validateSubmitAssignment } = require('../../validations/validators');

const router = express.Router();

// Official submit endpoint by assignmentId
router.post(
  '/:assignmentId/submit',
  authenticate,
  authorizeRoles(roles.STUDENT),
  validateSubmitAssignment,
  assignmentController.submitAssignmentById
);

router.post(
  '/:assignmentId/submissions',
  authenticate,
  authorizeRoles(roles.STUDENT),
  validateSubmitAssignment,
  assignmentController.submitAssignmentById
);

module.exports = router;
