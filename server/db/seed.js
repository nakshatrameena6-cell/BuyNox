import bcrypt from 'bcryptjs';
import { checkDatabaseConnection, closePool, query } from './index.js';

const DEMO_PRODUCTS = [
  {
    name: 'Mechanical Keyboard TKL',
    description: 'Compact tenkeyless mechanical keyboard with tactile switches and detachable USB-C cable.',
    price_cents: 8900,
    stock: 18,
    category: 'Electronics'
  },
  {
    name: 'Wireless Ergonomic Mouse',
    description: 'Sculpted wireless mouse with adjustable DPI and silent primary clicks.',
    price_cents: 4500,
    stock: 25,
    category: 'Electronics'
  },
  {
    name: 'USB-C 7-in-1 Hub',
    description: 'Aluminum hub with 4K HDMI output, 100W pass-through charging, and SD card reader.',
    price_cents: 3400,
    stock: 30,
    category: 'Electronics'
  },
  {
    name: '27-Inch IPS Monitor Stand',
    description: 'Sturdy steel desk riser that elevates displays to eye level with under-shelf storage.',
    price_cents: 4200,
    stock: 12,
    category: 'Office'
  },
  {
    name: 'LED Task Desk Lamp',
    description: 'Dimmable desk lamp with three color temperatures and an articulated aluminum arm.',
    price_cents: 3800,
    stock: 14,
    category: 'Office'
  },
  {
    name: 'Hardcover Dot-Grid Notebook',
    description: 'Lay-flat A5 notebook with 160 numbered pages of 120gsm fountain-pen friendly paper.',
    price_cents: 1800,
    stock: 40,
    category: 'Office'
  },
  {
    name: 'Matte Desk Mat 900x400',
    description: 'Water-resistant stitched-edge desk pad in charcoal wool-blend felt.',
    price_cents: 2400,
    stock: 22,
    category: 'Office'
  },
  {
    name: 'Insulated Pour-Over Kettle',
    description: 'Gooseneck stainless steel kettle with precision spout and stay-cool handle.',
    price_cents: 5600,
    stock: 10,
    category: 'Home & Kitchen'
  },
  {
    name: 'Ceramic Burr Coffee Grinder',
    description: 'Manual coffee grinder with stepped coarseness dial and glass grounds jar.',
    price_cents: 3200,
    stock: 16,
    category: 'Home & Kitchen'
  },
  {
    name: 'Double-Wall Glass Mug Set',
    description: 'Set of two 300ml borosilicate glass mugs that keep drinks hot without condensation.',
    price_cents: 2600,
    stock: 20,
    category: 'Home & Kitchen'
  },
  {
    name: 'Cast Iron Skillet 26cm',
    description: 'Pre-seasoned heavy-gauge skillet suitable for stovetop, oven, and induction.',
    price_cents: 4800,
    stock: 4,
    category: 'Home & Kitchen'
  },
  {
    name: 'Waxed Canvas Laptop Sleeve',
    description: 'Padded 14-inch laptop sleeve with water-repellent exterior and front pocket.',
    price_cents: 3600,
    stock: 15,
    category: 'Accessories'
  },
  {
    name: 'Braided USB-C Cable 2m',
    description: 'Nylon-braided 100W USB-C to USB-C charging and data cable.',
    price_cents: 1400,
    stock: 50,
    category: 'Accessories'
  },
  {
    name: 'Anodized Aluminum Pen',
    description: 'Machined refillable rollerball pen with balanced weight and clip.',
    price_cents: 2900,
    stock: 3,
    category: 'Accessories'
  }
];

try {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set before running db:seed');
  }
  if (adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  }

  await checkDatabaseConnection();

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO NOTHING`,
    ['Store Admin', adminEmail, passwordHash]
  );

  const { rows } = await query('SELECT COUNT(*)::int AS count FROM products');
  if (rows[0].count === 0) {
    for (const product of DEMO_PRODUCTS) {
      await query(
        `INSERT INTO products (name, description, price_cents, stock, category, image_url)
         VALUES ($1, $2, $3, $4, $5, NULL)`,
        [product.name, product.description, product.price_cents, product.stock, product.category]
      );
    }
    console.log(`Seeded admin user and ${DEMO_PRODUCTS.length} demo products.`);
  } else {
    console.log('Admin user ensured; products already exist, skipping demo product insert.');
  }
} catch (err) {
  console.error('Database seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
