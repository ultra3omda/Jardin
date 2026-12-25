import type { Evaluation, Grade } from '@prisma/client';

import type { EvaluationResponseDto, GradeResponseDto } from './dto/evaluation.dto';

export function toEvaluationResponse(evaluation: Evaluation): EvaluationResponseDto {
  return {
    id: evaluation.id,
    classId: evaluation.classId,
    subjectId: evaluation.subjectId,
    gradePeriodId: evaluation.gradePeriodId,
    title: evaluation.title,
    date: evaluation.date,
    maxScore: evaluation.maxScore,
    createdById: evaluation.createdById,
    createdAt: evaluation.createdAt,
    updatedAt: evaluation.updatedAt,
  };
}

export function toGradeResponse(grade: Grade): GradeResponseDto {
  return {
    id: grade.id,
    evaluationId: grade.evaluationId,
    studentId: grade.studentId,
    score: grade.score,
    createdAt: grade.createdAt,
    updatedAt: grade.updatedAt,
  };
}
