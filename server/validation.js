import { z } from 'zod';

export const MAX_LINE_QUANTITY = 20;

export function parseBody(schema, body) {
  return schema.parse(body ?? {});
}

export function parseQuery(schema, query) {
  return schema.parse(query ?? {});
}

export function parseId(value, label = 'id') {
  const parsed = z.coerce.number().int().positive().safeParse(value);
  if (!parsed.success) {
    throw new z.ZodError([
      {
        code: 'custom',
        path: [label],
        message: 'Must be a positive integer'
      }
    ]);
  }
  return parsed.data;
}

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(1, 'Password is required')
});

export const productsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['price', 'newest', 'name']).default('newest'),
  order: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const cartAddSchema = z.object({
  productId: z.coerce.number().int().positive('Valid productId is required'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(MAX_LINE_QUANTITY, `Maximum ${MAX_LINE_QUANTITY} per item`)
});

export const cartUpdateSchema = z.object({
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(MAX_LINE_QUANTITY, `Maximum ${MAX_LINE_QUANTITY} per item`)
});

export const checkoutSchema = z.object({
  shippingName: z.string().trim().min(2, 'Recipient name is required').max(100),
  shippingAddress: z.string().trim().min(5, 'Shipping address is required').max(300),
  shippingPhone: z.string().trim().min(6, 'Phone number is required').max(30)
});

const optionalImageUrl = z
  .union([z.string().trim().url('Must be a valid URL').max(500), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

export const adminProductCreateSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(150),
  description: z.string().trim().min(1, 'Description is required').max(2000),
  priceCents: z.coerce.number().int('Price must be integer cents').min(0, 'Price cannot be negative'),
  stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative'),
  category: z.string().trim().min(1, 'Category is required').max(80),
  imageUrl: optionalImageUrl,
  isActive: z.boolean().optional()
});

export const adminProductUpdateSchema = adminProductCreateSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided'
  });

export const adminOrdersQuerySchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const adminOrderStatusSchema = z.object({
  status: z.enum(['confirmed', 'shipped', 'delivered', 'cancelled'])
});
