import { ApiProperty } from '@nestjs/swagger';
import { MealRegime, ReservationStatus } from '@prisma/client';

/** Where an allergy was written: the diet, or one of two fields of the health record. */
export const ALLERGY_SOURCES = ['MEAL_PLAN', 'HEALTH_RECORD', 'DIETARY_RESTRICTIONS'] as const;

export class DeclaredAllergyDto {
  @ApiProperty({ enum: ALLERGY_SOURCES }) source!: (typeof ALLERGY_SOURCES)[number];
  @ApiProperty({ description: 'As it was typed' }) text!: string;
}

export class AllergyWarningDto {
  @ApiProperty({ description: 'Dish of the day to check' }) dish!: string;
  @ApiProperty({ description: 'What it contains' }) contains!: string;
  @ApiProperty({ description: 'What was written about the pupil' }) allergy!: string;
}

export class PupilDietDto {
  @ApiProperty({ enum: MealRegime, description: 'STANDARD without a diet in force' })
  regime!: MealRegime;

  @ApiProperty({ type: String, nullable: true }) dietNotes!: string | null;
  @ApiProperty({ type: [DeclaredAllergyDto] }) allergies!: DeclaredAllergyDto[];
}

/** A meal, with what the kitchen must know of the child who eats it. */
export class ReservationResponseDto extends PupilDietDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty() date!: Date;
  @ApiProperty({ enum: ReservationStatus }) status!: ReservationStatus;
  @ApiProperty() createdById!: string;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiProperty({
    type: [AllergyWarningDto],
    description: 'Dishes of the day the pupil may be allergic to. An empty list is no guarantee.',
  })
  warnings!: AllergyWarningDto[];
}

class MealsOfDayDto {
  @ApiProperty() date!: Date;
  @ApiProperty() count!: number;
}

class MealsOfDietDto {
  @ApiProperty({ enum: MealRegime }) regime!: MealRegime;
  @ApiProperty() count!: number;
}

/** Meals booked or served in a period, twice over: both columns have the same sum. */
export class CanteenStatsResponseDto {
  @ApiProperty({ type: [MealsOfDayDto] }) perDay!: MealsOfDayDto[];
  @ApiProperty({ type: [MealsOfDietDto] }) regimes!: MealsOfDietDto[];
}
