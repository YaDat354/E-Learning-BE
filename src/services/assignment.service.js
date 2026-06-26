const assignmentModel = require('../models/assignment.model');
const courseModel = require('../models/course.model');
const lessonModel = require('../models/lesson.model');
const enrollmentModel = require('../models/enrollment.model');
const HttpError = require('../utils/http-error');
const { assertTeacherOwnsCourse, OWNERSHIP_ERROR_CODE } = require('../utils/ownership');

const mapAssignmentPayload = (assignment) => {
  if (!assignment) return assignment;

  return {
    ...assignment,
    assignmentId: assignment.id,
    courseId: assignment.course_id,
    lessonId: assignment.lesson_id,
    dueDate: assignment.due_date,
    maxScore: assignment.max_score,
    createdAt: assignment.created_at,
    updatedAt: assignment.updated_at,
  };
};

const mapSubmissionPayload = (submission) => {
  if (!submission) return submission;

  const files = submission.file_url ? [submission.file_url] : [];
  const status = submission.graded_at ? 'graded' : 'submitted';

  return {
    id: submission.id,
    submissionId: submission.id,
    assignmentId: submission.assignment_id,
    lessonId: submission.lesson_id || null,
    studentId: submission.student_id,
    content: submission.content,
    submittedAt: submission.submitted_at,
    files,
    status,
    // Backward compatibility fields
    ...submission,
    fileUrl: submission.file_url,
    gradedAt: submission.graded_at,
  };
};

const parseSubmissionInput = (body = {}) => {
  const content = [body.content, body.text, body.answer]
    .find((value) => typeof value === 'string' && value.trim().length > 0) || null;

  const fileCandidates = [];
  if (typeof body.fileUrl === 'string' && body.fileUrl.trim()) fileCandidates.push(body.fileUrl.trim());
  if (typeof body.file_url === 'string' && body.file_url.trim()) fileCandidates.push(body.file_url.trim());
  if (typeof body.file === 'string' && body.file.trim()) fileCandidates.push(body.file.trim());

  if (Array.isArray(body.files)) {
    for (const item of body.files) {
      if (typeof item === 'string' && item.trim()) {
        fileCandidates.push(item.trim());
        continue;
      }

      if (item && typeof item === 'object') {
        if (typeof item.url === 'string' && item.url.trim()) fileCandidates.push(item.url.trim());
        if (typeof item.fileUrl === 'string' && item.fileUrl.trim()) fileCandidates.push(item.fileUrl.trim());
        if (typeof item.path === 'string' && item.path.trim()) fileCandidates.push(item.path.trim());
      }
    }
  }

  return {
    content,
    fileUrl: fileCandidates[0] || null,
  };
};

const resolveAssignmentByLesson = async (lesson) => {
  const existed = await assignmentModel.findByLessonId(lesson.id);
  if (existed) return existed;

  const title = `Assignment for ${lesson.title || 'lesson'}`;
  return assignmentModel.create({
    courseId: lesson.course_id,
    lessonId: lesson.id,
    title,
    description: 'Auto-created by submission flow for lesson-based submission',
    dueDate: null,
    maxScore: 100,
  });
};

// ── Helpers ───────────────────────────────────────────────────

const requireCourse = async (courseId) => {
  const course = await courseModel.findById(courseId);
  if (!course) throw new HttpError(404, 'Course not found');
  return course;
};

const requireAssignment = async (courseId, assignmentId) => {
  const assignment = await assignmentModel.findById(assignmentId);
  if (!assignment || assignment.course_id !== courseId) throw new HttpError(404, 'Assignment not found');
  return assignment;
};

const requireLesson = async (courseId, lessonId) => {
  if (!lessonId) return null;
  const lesson = await lessonModel.findById(lessonId);
  if (!lesson || lesson.course_id !== courseId) {
    throw new HttpError(404, 'Lesson not found for this course');
  }
  return lesson;
};

const assertStudentCanSubmit = async (courseId, user) => {
  if (!user || user.role !== 'student') {
    throw new HttpError(403, 'Only users with student role can submit assignments', 'FORBIDDEN_ROLE');
  }

  const enrollment = await enrollmentModel.findByStudentAndCourse(user.id, courseId);
  if (!enrollment) {
    throw new HttpError(403, 'You are not allowed to submit this assignment', 'RESOURCE_NOT_OWNED');
  }
};

const assertTeacherOwns = (course, user) => {
  assertTeacherOwnsCourse(course, user, OWNERSHIP_ERROR_CODE);
};

// ── Assignment CRUD ───────────────────────────────────────────

const getAssignments = async (courseId, currentUser = null) => {
  const course = await requireCourse(courseId);
  if (currentUser && currentUser.role === 'teacher') {
    assertTeacherOwns(course, currentUser);
  }
  const assignments = await assignmentModel.findByCourseId(courseId);
  return assignments.map(mapAssignmentPayload);
};

const getAssignmentById = async (courseId, assignmentId, currentUser = null) => {
  const course = await requireCourse(courseId);
  if (currentUser && currentUser.role === 'teacher') {
    assertTeacherOwns(course, currentUser);
  }
  const assignment = await requireAssignment(courseId, assignmentId);
  return mapAssignmentPayload(assignment);
};

const createAssignment = async (courseId, body, user) => {
  const course = await requireCourse(courseId);
  assertTeacherOwns(course, user);
  const { lessonId, title, description, dueDate, maxScore } = body;
  await requireLesson(courseId, lessonId || null);
  const created = await assignmentModel.create({ courseId, lessonId, title, description, dueDate, maxScore });
  return mapAssignmentPayload(created);
};

const updateAssignment = async (courseId, assignmentId, body, user) => {
  const course = await requireCourse(courseId);
  assertTeacherOwns(course, user);
  await requireAssignment(courseId, assignmentId);
  if (body.lessonId !== undefined) {
    await requireLesson(courseId, body.lessonId || null);
  }
  const updated = await assignmentModel.update(assignmentId, body);
  return mapAssignmentPayload(updated);
};

const deleteAssignment = async (courseId, assignmentId, user) => {
  const course = await requireCourse(courseId);
  assertTeacherOwns(course, user);
  await requireAssignment(courseId, assignmentId);
  await assignmentModel.remove(assignmentId);
};

// ── Submissions ───────────────────────────────────────────────

const submitAssignment = async (courseId, assignmentId, body, user) => {
  await requireCourse(courseId);
  const assignment = await requireAssignment(courseId, assignmentId);
  await assertStudentCanSubmit(courseId, user);

  if (!assignment.lesson_id) {
    throw new HttpError(422, 'Assignment is not linked to a lesson yet');
  }

  const existing = await assignmentModel.findSubmission(assignmentId, user.id);
  if (existing) throw new HttpError(409, 'Already submitted this assignment');

  const { content, fileUrl } = parseSubmissionInput(body);
  const submission = await assignmentModel.createSubmission({ assignmentId, studentId: user.id, content, fileUrl });
  return mapSubmissionPayload({
    ...submission,
    lesson_id: assignment.lesson_id,
  });
};

const submitAssignmentById = async (assignmentId, body, user) => {
  const assignment = await assignmentModel.findById(assignmentId);
  if (!assignment) {
    throw new HttpError(404, 'Assignment not found');
  }

  await assertStudentCanSubmit(assignment.course_id, user);

  if (!assignment.lesson_id) {
    throw new HttpError(422, 'Assignment is not linked to a lesson yet');
  }

  const existing = await assignmentModel.findSubmission(assignmentId, user.id);
  if (existing) throw new HttpError(409, 'Already submitted this assignment');

  const { content, fileUrl } = parseSubmissionInput(body);
  const submission = await assignmentModel.createSubmission({ assignmentId, studentId: user.id, content, fileUrl });
  return mapSubmissionPayload({
    ...submission,
    lesson_id: assignment.lesson_id,
  });
};

const submitAssignmentByLesson = async (lessonId, body, user) => {
  const lesson = await lessonModel.findById(lessonId);
  if (!lesson) {
    throw new HttpError(422, 'Validation failed', 'VALIDATION_FAILED', {
      errors: ['lessonId invalid'],
    });
  }

  await assertStudentCanSubmit(lesson.course_id, user);
  const assignment = await resolveAssignmentByLesson(lesson);

  const existing = await assignmentModel.findSubmission(assignment.id, user.id);
  if (existing) throw new HttpError(409, 'Already submitted this assignment');

  const { content, fileUrl } = parseSubmissionInput(body);
  const submission = await assignmentModel.createSubmission({
    assignmentId: assignment.id,
    studentId: user.id,
    content,
    fileUrl,
  });

  return mapSubmissionPayload({
    ...submission,
    lesson_id: lesson.id,
  });
};

const getSubmissions = async (courseId, assignmentId, user) => {
  const course = await requireCourse(courseId);
  assertTeacherOwns(course, user);
  const assignment = await requireAssignment(courseId, assignmentId);
  const submissions = await assignmentModel.findSubmissionsByAssignment(assignmentId);
  return submissions.map((submission) => mapSubmissionPayload({
    ...submission,
    lesson_id: assignment.lesson_id,
  }));
};

const getMySubmissions = async (user) => {
  if (!user || user.role !== 'student') {
    throw new HttpError(403, 'Only users with student role can view their submissions', 'FORBIDDEN_ROLE');
  }

  const rows = await assignmentModel.findSubmissionsByStudent(user.id);

  return rows.map((row) => ({
    id: row.id,
    ...row,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    content: row.content,
    fileUrl: row.file_url,
    submittedAt: row.submitted_at,
    files: row.file_url ? [row.file_url] : [],
    status: row.graded_at ? 'graded' : 'submitted',
    gradedAt: row.graded_at,
    assignmentTitle: row.assignment_title,
    courseId: row.course_id,
    courseTitle: row.course_title,
    lessonId: row.lesson_id,
    lessonTitle: row.lesson_title,
  }));
};

const gradeSubmission = async (courseId, assignmentId, submissionId, body, user) => {
  const course = await requireCourse(courseId);
  assertTeacherOwns(course, user);
  const assignment = await requireAssignment(courseId, assignmentId);

  const result = await assignmentModel.gradeSubmission(submissionId, body);
  if (!result) throw new HttpError(404, 'Submission not found');
  return mapSubmissionPayload({
    ...result,
    lesson_id: assignment.lesson_id,
  });
};

module.exports = {
  getAssignments, getAssignmentById, createAssignment, updateAssignment, deleteAssignment,
  submitAssignment, submitAssignmentById, submitAssignmentByLesson, getSubmissions, getMySubmissions, gradeSubmission,
};
