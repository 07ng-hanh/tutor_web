import { z } from "zod";

export const customParameterInputSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_]+$/, "Mã tham số chỉ gồm chữ thường, số và dấu _."),
  label: z.string().trim().min(1, "Nhập tên tham số.").max(80),
  valueType: z.string().trim().min(1, "Nhập kiểu giá trị.").max(80),
  source: z.string().trim().min(1).max(80).default("Giáo viên nhập"),
});

export type CustomParameterInput = z.infer<typeof customParameterInputSchema>;

export const createStudentSchema = z.object({
  studentCode: z
    .string()
    .trim()
    .min(2, "Mã học sinh tối thiểu 2 ký tự.")
    .max(24)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Mã học sinh chỉ gồm chữ cái không dấu, số, - hoặc _."
    ),
  fullName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập họ tên học sinh.")
    .max(100),
  targetLevel: z.string().trim().max(60).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .optional(),
  notes: z.string().trim().max(1000).optional(),
  templateIds: z
    .array(z.string().uuid())
    .min(1, "Chọn ít nhất 1 môn học từ template."),
  createIntakeSession: z.boolean().default(true),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const createCustomTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã môn tối thiểu 2 ký tự.")
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã môn chỉ gồm chữ không dấu, số, - hoặc _."),
  name: z.string().trim().min(2, "Nhập tên môn học.").max(100),
  description: z.string().trim().max(300).optional(),
  parameters: z
    .array(customParameterInputSchema)
    .min(1, "Khai báo ít nhất 1 tham số đánh giá cho môn mới."),
});

export const addSubjectToStudentSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("existing_template"),
    studentId: z.string().uuid(),
    templateId: z.string().uuid("Chọn template môn học."),
  }),
  z.object({
    mode: z.literal("new_custom_template"),
    studentId: z.string().uuid(),
    code: createCustomTemplateSchema.shape.code,
    name: createCustomTemplateSchema.shape.name,
    description: createCustomTemplateSchema.shape.description,
    parameters: createCustomTemplateSchema.shape.parameters,
  }),
]);

export type AddSubjectToStudentInput = z.infer<typeof addSubjectToStudentSchema>;
