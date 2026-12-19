const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const CATEGORIES = [
  { name: 'Wires & Cables', description: 'FR/FRLS copper house wires, flexible cables, armored cables' },
  { name: 'MCBs & Switchgear', description: 'MCB, RCCB, isolators, DB boxes, DOL starters' },
  { name: 'Switches & Sockets', description: 'Modular switches, sockets, regulators, extension boards' },
  { name: 'LED Lighting', description: 'LED bulbs, battens/tubelights, panel lights, flood lights' },
  { name: 'Fans & Coolers', description: 'Ceiling fans, BLDC fans, wall/table fans, exhaust fans, air coolers' },
  { name: 'Conduit Pipes & Fittings', description: 'PVC conduit pipes, bends, junction boxes, casing-capping' },
  { name: 'Kitchen & Appliances', description: 'Mixer grinders, electric irons, geysers, immersion rods' },
  { name: 'Gas Stoves & Spares', description: 'Glass & SS gas stoves, burners, Suraksha pipes, regulators' },
  { name: 'Motors & Pumps', description: 'Monoblock pumps, submersible sets, industrial 3-phase motors' },
  { name: 'Accessories & Tools', description: 'Insulation tape, holders, test lamps, multimeters, capacitors' },
];

const PRODUCTS = [
  // Wires & Cables (HSN 8544, GST 18%)
  { sku: 'WIR-1001', name: 'Polycab 1.0 sqmm FRLS Copper Wire (90m Coil)', category: 'Wires & Cables', brand: 'Polycab', unit: 'coil', purchasePrice: 980, sellingPrice: 1220, gstRate: 18, hsnCode: '8544', stockQty: 24, minStockAlert: 6, warrantyMonths: 0 },
  { sku: 'WIR-1002', name: 'Polycab 1.5 sqmm FRLS Copper Wire (90m Coil)', category: 'Wires & Cables', brand: 'Polycab', unit: 'coil', purchasePrice: 1450, sellingPrice: 1790, gstRate: 18, hsnCode: '8544', stockQty: 18, minStockAlert: 5, warrantyMonths: 0 },
  { sku: 'WIR-1003', name: 'Finolex 2.5 sqmm FRLS Copper Wire (90m Coil)', category: 'Wires & Cables', brand: 'Finolex', unit: 'coil', purchasePrice: 2290, sellingPrice: 2790, gstRate: 18, hsnCode: '8544', stockQty: 14, minStockAlert: 5, warrantyMonths: 0 },
  { sku: 'WIR-1004', name: 'Havells 4.0 sqmm Life Line Plus Wire (90m Coil)', category: 'Wires & Cables', brand: 'Havells', unit: 'coil', purchasePrice: 3580, sellingPrice: 4350, gstRate: 18, hsnCode: '8544', stockQty: 4, minStockAlert: 5, warrantyMonths: 0 },
  { sku: 'WIR-1005', name: '3-Core 1.5 sqmm Flexible Round Submersible Cable', category: 'Wires & Cables', brand: 'RR Kabel', unit: 'meter', purchasePrice: 42, sellingPrice: 58, gstRate: 18, hsnCode: '8544', stockQty: 180, minStockAlert: 30, warrantyMonths: 0 },
  { sku: 'WIR-1006', name: '2-Core 0.75 sqmm Parallel Service Wire', category: 'Wires & Cables', brand: 'Anchor', unit: 'meter', purchasePrice: 18, sellingPrice: 28, gstRate: 18, hsnCode: '8544', stockQty: 120, minStockAlert: 25, warrantyMonths: 0 },

  // MCBs & Switchgear (HSN 8536, GST 18%)
  { sku: 'MCB-2001', name: 'Legrand RX3 16A Single Pole MCB (C-Curve)', category: 'MCBs & Switchgear', brand: 'Legrand', unit: 'pcs', purchasePrice: 145, sellingPrice: 215, gstRate: 18, hsnCode: '8536', stockQty: 38, minStockAlert: 10, warrantyMonths: 24 },
  { sku: 'MCB-2002', name: 'Havells Euro-II 32A Double Pole MCB', category: 'MCBs & Switchgear', brand: 'Havells', unit: 'pcs', purchasePrice: 410, sellingPrice: 580, gstRate: 18, hsnCode: '8536', stockQty: 16, minStockAlert: 5, warrantyMonths: 24 },
  { sku: 'MCB-2003', name: 'Schneider Acti9 40A 30mA RCCB (2-Pole)', category: 'MCBs & Switchgear', brand: 'Schneider', unit: 'pcs', purchasePrice: 1680, sellingPrice: 2250, gstRate: 18, hsnCode: '8536', stockQty: 6, minStockAlert: 3, warrantyMonths: 24 },
  { sku: 'MCB-2004', name: '8-Way SPN Double Door Distribution Board (DB Box)', category: 'MCBs & Switchgear', brand: 'Legrand', unit: 'pcs', purchasePrice: 920, sellingPrice: 1280, gstRate: 18, hsnCode: '8537', stockQty: 3, minStockAlert: 4, warrantyMonths: 12 },
  { sku: 'MCB-2005', name: 'L&T DOL Motor Starter Panel (9A-14A)', category: 'MCBs & Switchgear', brand: 'L&T', unit: 'pcs', purchasePrice: 1420, sellingPrice: 1890, gstRate: 18, hsnCode: '8536', stockQty: 5, minStockAlert: 2, warrantyMonths: 12 },

  // Switches & Sockets (HSN 8536, GST 18%)
  { sku: 'SWI-3001', name: 'Anchor Roma 6A 1-Way Modular Switch (Box of 20)', category: 'Switches & Sockets', brand: 'Anchor', unit: 'box', purchasePrice: 420, sellingPrice: 620, gstRate: 18, hsnCode: '8536', stockQty: 15, minStockAlert: 4, warrantyMonths: 60 },
  { sku: 'SWI-3002', name: 'Anchor Roma 16A Power Socket with Shutter', category: 'Switches & Sockets', brand: 'Anchor', unit: 'pcs', purchasePrice: 88, sellingPrice: 135, gstRate: 18, hsnCode: '8536', stockQty: 45, minStockAlert: 10, warrantyMonths: 60 },
  { sku: 'SWI-3003', name: 'Legrand Mylinc 2-Module Step Fan Regulator', category: 'Switches & Sockets', brand: 'Legrand', unit: 'pcs', purchasePrice: 210, sellingPrice: 310, gstRate: 18, hsnCode: '8536', stockQty: 22, minStockAlert: 5, warrantyMonths: 24 },
  { sku: 'SWI-3004', name: 'GM 4-Socket Spike Guard Extension Board (2m)', category: 'Switches & Sockets', brand: 'GM Modular', unit: 'pcs', purchasePrice: 290, sellingPrice: 420, gstRate: 18, hsnCode: '8536', stockQty: 12, minStockAlert: 4, warrantyMonths: 12 },
  { sku: 'SWI-3005', name: '6-Module Concealed Metal Modular Box', category: 'Switches & Sockets', brand: 'GreatWhite', unit: 'pcs', purchasePrice: 62, sellingPrice: 95, gstRate: 18, hsnCode: '7326', stockQty: 30, minStockAlert: 10, warrantyMonths: 0 },

  // LED Lighting (HSN 9405 / 8539, GST 12%)
  { sku: 'LED-4001', name: 'Philips 9W LED Bulb Cool Daylight (B22)', category: 'LED Lighting', brand: 'Philips', unit: 'pcs', purchasePrice: 52, sellingPrice: 85, gstRate: 12, hsnCode: '8539', stockQty: 95, minStockAlert: 20, warrantyMonths: 12 },
  { sku: 'LED-4002', name: 'Surya 20W Slim LED Tubelight Batten (4 Feet)', category: 'LED Lighting', brand: 'Surya', unit: 'pcs', purchasePrice: 128, sellingPrice: 185, gstRate: 12, hsnCode: '9405', stockQty: 42, minStockAlert: 10, warrantyMonths: 12 },
  { sku: 'LED-4003', name: 'Crompton 12W Round Recessed LED Panel Light', category: 'LED Lighting', brand: 'Crompton', unit: 'pcs', purchasePrice: 235, sellingPrice: 340, gstRate: 12, hsnCode: '9405', stockQty: 28, minStockAlert: 6, warrantyMonths: 24 },
  { sku: 'LED-4004', name: 'Havells 36W 2x2 Square False Ceiling LED Panel', category: 'LED Lighting', brand: 'Havells', unit: 'pcs', purchasePrice: 620, sellingPrice: 890, gstRate: 12, hsnCode: '9405', stockQty: 9, minStockAlert: 3, warrantyMonths: 24 },
  { sku: 'LED-4005', name: 'Wipro 50W Waterproof IP66 LED Flood Light', category: 'LED Lighting', brand: 'Wipro', unit: 'pcs', purchasePrice: 440, sellingPrice: 680, gstRate: 12, hsnCode: '9405', stockQty: 0, minStockAlert: 4, warrantyMonths: 24 },
  { sku: 'LED-4006', name: 'Syska 15W Emergency Inverter LED Bulb (B22)', category: 'LED Lighting', brand: 'Syska', unit: 'pcs', purchasePrice: 240, sellingPrice: 360, gstRate: 12, hsnCode: '8539', stockQty: 14, minStockAlert: 5, warrantyMonths: 12 },

  // Fans & Coolers (HSN 8414, GST 18%)
  { sku: 'FAN-5001', name: 'Crompton HighSpeed 1200mm Ceiling Fan (Brown)', category: 'Fans & Coolers', brand: 'Crompton', unit: 'pcs', purchasePrice: 1180, sellingPrice: 1490, gstRate: 18, hsnCode: '8414', stockQty: 15, minStockAlert: 4, warrantyMonths: 24 },
  { sku: 'FAN-5002', name: 'Atomberg Renesa 1200mm BLDC Fan with Remote', category: 'Fans & Coolers', brand: 'Atomberg', unit: 'pcs', purchasePrice: 2380, sellingPrice: 2950, gstRate: 18, hsnCode: '8414', stockQty: 8, minStockAlert: 3, warrantyMonths: 36 },
  { sku: 'FAN-5003', name: 'Usha Mist Air 400mm High-Speed Wall Fan', category: 'Fans & Coolers', brand: 'Usha', unit: 'pcs', purchasePrice: 1320, sellingPrice: 1690, gstRate: 18, hsnCode: '8414', stockQty: 7, minStockAlert: 3, warrantyMonths: 24 },
  { sku: 'FAN-5004', name: 'Almonard 18-inch Heavy Industrial Exhaust Fan', category: 'Fans & Coolers', brand: 'Almonard', unit: 'pcs', purchasePrice: 2290, sellingPrice: 2990, gstRate: 18, hsnCode: '8414', stockQty: 4, minStockAlert: 2, warrantyMonths: 12 },
  { sku: 'FAN-5005', name: 'Symphony / Bajaj 25L Personal Room Air Cooler', category: 'Fans & Coolers', brand: 'Bajaj', unit: 'pcs', purchasePrice: 3250, sellingPrice: 4190, gstRate: 18, hsnCode: '8479', stockQty: 5, minStockAlert: 2, warrantyMonths: 12 },
  { sku: 'FAN-5006', name: 'Kenstar 55L Heavy Desert Air Cooler (Honeycomb)', category: 'Fans & Coolers', brand: 'Kenstar', unit: 'pcs', purchasePrice: 4950, sellingPrice: 6390, gstRate: 18, hsnCode: '8479', stockQty: 2, minStockAlert: 3, warrantyMonths: 12 },

  // Conduit Pipes & Fittings (HSN 3917, GST 18%)
  { sku: 'CON-6001', name: 'Precision 25mm HMS PVC Conduit Pipe (3m Length)', category: 'Conduit Pipes & Fittings', brand: 'Precision', unit: 'pcs', purchasePrice: 48, sellingPrice: 75, gstRate: 18, hsnCode: '3917', stockQty: 85, minStockAlert: 20, warrantyMonths: 0 },
  { sku: 'CON-6002', name: '25mm PVC Deep Junction Box (4-Way)', category: 'Conduit Pipes & Fittings', brand: 'Precision', unit: 'pcs', purchasePrice: 12, sellingPrice: 22, gstRate: 18, hsnCode: '3917', stockQty: 140, minStockAlert: 25, warrantyMonths: 0 },
  { sku: 'CON-6003', name: '20mm White PVC Casing-Capping Channel (2m)', category: 'Conduit Pipes & Fittings', brand: 'Modi', unit: 'pcs', purchasePrice: 32, sellingPrice: 55, gstRate: 18, hsnCode: '3917', stockQty: 60, minStockAlert: 15, warrantyMonths: 0 },

  // Kitchen & Appliances (HSN 8509 / 8516, GST 18%)
  { sku: 'KIT-7001', name: 'Bajaj 500W Mixer Grinder (3 SS Jars)', category: 'Kitchen & Appliances', brand: 'Bajaj', unit: 'pcs', purchasePrice: 1480, sellingPrice: 1950, gstRate: 18, hsnCode: '8509', stockQty: 10, minStockAlert: 3, warrantyMonths: 24 },
  { sku: 'KIT-7002', name: 'Sujata 900W Heavy Duty Mixer Grinder (3 Jars)', category: 'Kitchen & Appliances', brand: 'Sujata', unit: 'pcs', purchasePrice: 3850, sellingPrice: 4750, gstRate: 18, hsnCode: '8509', stockQty: 3, minStockAlert: 2, warrantyMonths: 12 },
  { sku: 'KIT-7003', name: 'Usha 1000W Heavy Weight Dry Iron', category: 'Kitchen & Appliances', brand: 'Usha', unit: 'pcs', purchasePrice: 490, sellingPrice: 690, gstRate: 18, hsnCode: '8516', stockQty: 14, minStockAlert: 4, warrantyMonths: 24 },
  { sku: 'KIT-7004', name: 'Crompton 15L Storage Electric Water Geyser', category: 'Kitchen & Appliances', brand: 'Crompton', unit: 'pcs', purchasePrice: 4950, sellingPrice: 6250, gstRate: 18, hsnCode: '8516', stockQty: 0, minStockAlert: 2, warrantyMonths: 24 },

  // Gas Stoves & Spares (HSN 7321, GST 5% / 18%)
  { sku: 'GAS-8001', name: 'Sunflame 2-Burner Stainless Steel Gas Stove (ISI)', category: 'Gas Stoves & Spares', brand: 'Sunflame', unit: 'pcs', purchasePrice: 1380, sellingPrice: 1850, gstRate: 18, hsnCode: '7321', stockQty: 8, minStockAlert: 3, warrantyMonths: 24 },
  { sku: 'GAS-8002', name: 'Prestige 3-Burner Glass Top Gas Stove', category: 'Gas Stoves & Spares', brand: 'Prestige', unit: 'pcs', purchasePrice: 2350, sellingPrice: 3150, gstRate: 18, hsnCode: '7321', stockQty: 5, minStockAlert: 2, warrantyMonths: 24 },
  { sku: 'GAS-8003', name: 'Suraksha Steel Braided LPG Gas Hose (1.5m ISI)', category: 'Gas Stoves & Spares', brand: 'Suraksha', unit: 'pcs', purchasePrice: 165, sellingPrice: 260, gstRate: 18, hsnCode: '4009', stockQty: 26, minStockAlert: 6, warrantyMonths: 12 },

  // Motors & Pumps (HSN 8413 / 8501, GST 12% / 18%)
  { sku: 'MOT-9001', name: 'Kirloskar 1.0 HP Jalraaj Monoblock Water Pump', category: 'Motors & Pumps', brand: 'Kirloskar', unit: 'pcs', purchasePrice: 3920, sellingPrice: 4850, gstRate: 12, hsnCode: '8413', stockQty: 6, minStockAlert: 2, warrantyMonths: 18 },
  { sku: 'MOT-9002', name: 'Crompton 2.0 HP 3-Phase Induction Motor (B3)', category: 'Motors & Pumps', brand: 'Crompton', unit: 'pcs', purchasePrice: 6350, sellingPrice: 7850, gstRate: 18, hsnCode: '8501', stockQty: 2, minStockAlert: 2, warrantyMonths: 12 },

  // Accessories & Tools (HSN 3919 / 8532 / 9030, GST 18%)
  { sku: 'ACC-1001', name: 'Steelgrip PVC Insulation Tape (Box of 10 Rolls)', category: 'Accessories & Tools', brand: 'Steelgrip', unit: 'box', purchasePrice: 115, sellingPrice: 180, gstRate: 18, hsnCode: '3919', stockQty: 32, minStockAlert: 8, warrantyMonths: 0 },
  { sku: 'ACC-1002', name: 'Tibcon 2.5 mfd Fan Capacitor (Heavy Duty)', category: 'Accessories & Tools', brand: 'Tibcon', unit: 'pcs', purchasePrice: 26, sellingPrice: 55, gstRate: 18, hsnCode: '8532', stockQty: 75, minStockAlert: 15, warrantyMonths: 0 },
  { sku: 'ACC-1003', name: 'Meco Digital Clamp Meter (AC Current 400A)', category: 'Accessories & Tools', brand: 'Meco', unit: 'pcs', purchasePrice: 890, sellingPrice: 1290, gstRate: 18, hsnCode: '9030', stockQty: 4, minStockAlert: 2, warrantyMonths: 12 },
];

async function main() {
  console.log('Seeding Maruti Electrical database...');

  // 1. Shop Settings
  await prisma.setting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      shopName: 'Maruti Electrical and Repair Center',
      tagline: 'Complete Electrical Store, Switchgear, Appliances & Repair Solutions',
      phone: '086386 22914',
      email: 'marutielectrical.panvel@gmail.com',
      address: 'Shop no. 9, At. Ghot, Near KDP Office, Taloja, Panvel, Maharashtra 410208',
      state: 'Maharashtra',
      gstin: '27AABCM1234F1Z5',
      upiId: '8638622914@okbizaxis',
      invoicePrefix: 'INV',
      defaultGst: 18,
      lowStockThreshold: 5,
      terms:
        '1. Goods once sold will not be taken back without original invoice.\n2. Manufacturer warranty applies as per brand policy.\n3. Interest @18% p.a. will be charged on overdue credit bills.\n4. Subject to Panvel jurisdiction. E. & O.E.',
    },
  });

  // 2. Categories
  const categoryMap = {};
  for (const cat of CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
    categoryMap[cat.name] = saved.id;
  }

  // 3. Products
  const productMap = {};
  for (const prod of PRODUCTS) {
    const existing = await prisma.product.findUnique({ where: { sku: prod.sku } });
    if (!existing) {
      const created = await prisma.product.create({
        data: {
          sku: prod.sku,
          name: prod.name,
          categoryId: categoryMap[prod.category],
          brand: prod.brand,
          unit: prod.unit,
          purchasePrice: prod.purchasePrice,
          sellingPrice: prod.sellingPrice,
          gstRate: prod.gstRate,
          hsnCode: prod.hsnCode,
          stockQty: prod.stockQty,
          minStockAlert: prod.minStockAlert,
          warrantyMonths: prod.warrantyMonths,
          totalSold: 0,
        },
      });
      await prisma.stockMovement.create({
        data: {
          productId: created.id,
          type: 'PURCHASE',
          qty: prod.stockQty,
          previousQty: 0,
          newQty: prod.stockQty,
          referenceId: 'OPENING-STOCK',
          notes: 'Initial opening stock seeded',
        },
      });
      productMap[prod.sku] = created;
    } else {
      productMap[prod.sku] = existing;
    }
  }

  // 4. Customers
  const customersData = [
    { name: 'Ramesh Patil', phone: '9820123456', email: 'ramesh@example.com', address: 'Flat 302, Sector 11, Taloja Phase 1, Panvel', state: 'Maharashtra', gstin: null },
    { name: 'Sunita Deshmukh', phone: '9892987654', email: 'sunita.d@example.com', address: 'Ghot Gaon, Near KDP Office, Taloja, Panvel', state: 'Maharashtra', gstin: null },
    { name: 'Precision Engineering Works', phone: '9820987123', email: 'purchase@precisioneng.in', address: 'Plot W-42, Taloja MIDC, Panvel 410208', state: 'Maharashtra', gstin: '27AADCP5544M1Z2' },
    { name: 'Om Sai Electrical Contractors', phone: '9167543210', email: 'omsaicontractors@gmail.com', address: 'Sector 24, Kharghar, Navi Mumbai', state: 'Maharashtra', gstin: '27AAACO9988K1Z9' },
    { name: 'Suresh Patel Traders', phone: '9825011223', email: 'suresh.patel@gujarattrade.in', address: 'GIDC Phase 2, Vapi, Gujarat 396195', state: 'Gujarat', gstin: '24AABCS7766L1Z4' },
    { name: 'Walk-in Customer', phone: '9999999999', email: null, address: 'Taloja, Panvel', state: 'Maharashtra', gstin: null },
  ];

  const customerMap = {};
  for (const c of customersData) {
    const saved = await prisma.customer.upsert({
      where: { phone: c.phone },
      update: {},
      create: c,
    });
    customerMap[c.phone] = saved;
  }

  // 5. Users (Admin, Staff, Customer)
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);
  const custHash = await bcrypt.hash('Customer@123', 10);

  const adminUser = await prisma.user.upsert({
    where: { phone: '8638622914' },
    update: {},
    create: {
      name: 'Shop Owner (Admin)',
      email: 'admin@marutielectrical.in',
      phone: '8638622914',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { phone: '9820000001' },
    update: {},
    create: {
      name: 'Rahul Staff',
      email: 'staff@marutielectrical.in',
      phone: '9820000001',
      passwordHash: staffHash,
      role: 'STAFF',
    },
  });

  await prisma.user.upsert({
    where: { phone: '9820123456' },
    update: {},
    create: {
      name: 'Ramesh Patil',
      email: 'ramesh@example.com',
      phone: '9820123456',
      passwordHash: custHash,
      role: 'CUSTOMER',
      customerId: customerMap['9820123456'].id,
    },
  });

  // 6. Seed Historical Invoices only if none exist yet
  const existingInvCount = await prisma.invoice.count();
  if (existingInvCount === 0) {
    const daysAgo = (n) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      d.setHours(11 + (n % 7), 15, 0, 0);
      return d;
    };

    const seedInvoices = [
      {
        invoiceNo: 'INV-2026-0001',
        customerPhone: '9820123456',
        date: daysAgo(12),
        paymentMode: 'UPI',
        paidRatio: 1,
        discount: 100,
        items: [
          { sku: 'FAN-5001', qty: 2 },
          { sku: 'LED-4002', qty: 4 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0002',
        customerPhone: '9820987123',
        date: daysAgo(9),
        paymentMode: 'UPI',
        paidRatio: 1,
        discount: 500,
        items: [
          { sku: 'FAN-5004', qty: 2 },
          { sku: 'MCB-2005', qty: 1 },
          { sku: 'WIR-1003', qty: 2 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0003',
        customerPhone: '9167543210',
        date: daysAgo(7),
        paymentMode: 'CREDIT',
        paidRatio: 0.5,
        discount: 0,
        items: [
          { sku: 'WIR-1001', qty: 5 },
          { sku: 'WIR-1002', qty: 4 },
          { sku: 'MCB-2001', qty: 10 },
          { sku: 'SWI-3001', qty: 2 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0004',
        customerPhone: '9825011223', // Gujarat => IGST!
        date: daysAgo(5),
        paymentMode: 'UPI',
        paidRatio: 1,
        discount: 200,
        items: [
          { sku: 'MOT-9001', qty: 1 },
          { sku: 'ACC-1003', qty: 2 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0005',
        customerPhone: '9892987654',
        date: daysAgo(3),
        paymentMode: 'CASH',
        paidRatio: 1,
        discount: 50,
        items: [
          { sku: 'GAS-8002', qty: 1 },
          { sku: 'GAS-8003', qty: 1 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0006',
        customerPhone: '9820123456',
        date: daysAgo(1),
        paymentMode: 'CARD',
        paidRatio: 0.6,
        discount: 0,
        items: [
          { sku: 'FAN-5002', qty: 1 },
          { sku: 'LED-4001', qty: 6 },
          { sku: 'SWI-3004', qty: 1 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0007',
        customerPhone: '9999999999',
        date: daysAgo(0),
        paymentMode: 'CASH',
        paidRatio: 1,
        discount: 0,
        items: [
          { sku: 'LED-4001', qty: 5 },
          { sku: 'LED-4002', qty: 2 },
          { sku: 'ACC-1002', qty: 3 },
        ],
      },
      {
        invoiceNo: 'INV-2026-0008',
        customerPhone: '9820987123',
        date: daysAgo(0),
        paymentMode: 'UPI',
        paidRatio: 1,
        discount: 150,
        items: [
          { sku: 'KIT-7001', qty: 1 },
          { sku: 'KIT-7003', qty: 1 },
          { sku: 'CON-6001', qty: 10 },
        ],
      },
    ];

    for (const inv of seedInvoices) {
      const customer = customerMap[inv.customerPhone];
      const isInterState = customer.state.toLowerCase() !== 'maharashtra';

      let subtotal = 0;
      const lineItems = [];
      for (const li of inv.items) {
        const p = productMap[li.sku];
        const lineSub = p.sellingPrice * li.qty;
        subtotal += lineSub;
        lineItems.push({ p, qty: li.qty, rate: p.sellingPrice, lineSub });
      }

      const discount = inv.discount;
      let totalTaxable = 0;
      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      const itemsCreate = lineItems.map(({ p, qty, rate, lineSub }) => {
        const discShare = subtotal > 0 ? (lineSub / subtotal) * discount : 0;
        const taxable = Math.round((lineSub - discShare) * 100) / 100;
        const taxAmt = Math.round(taxable * (p.gstRate / 100) * 100) / 100;
        const itemCgst = isInterState ? 0 : Math.round((taxAmt / 2) * 100) / 100;
        const itemSgst = isInterState ? 0 : Math.round((taxAmt - itemCgst) * 100) / 100;
        const itemIgst = isInterState ? taxAmt : 0;
        const lineTotal = Math.round((taxable + taxAmt) * 100) / 100;

        totalTaxable += taxable;
        cgst += itemCgst;
        sgst += itemSgst;
        igst += itemIgst;

        return {
          productId: p.id,
          productName: p.name,
          hsnCode: p.hsnCode,
          unit: p.unit,
          qty,
          rate,
          purchasePrice: p.purchasePrice,
          gstRate: p.gstRate,
          taxableAmount: taxable,
          cgst: itemCgst,
          sgst: itemSgst,
          igst: itemIgst,
          lineTotal,
          warrantyMonths: p.warrantyMonths,
        };
      });

      const exactGrand = totalTaxable + cgst + sgst + igst;
      const grandTotal = Math.round(exactGrand);
      const roundOff = Math.round((grandTotal - exactGrand) * 100) / 100;
      const paidAmount = Math.round(grandTotal * inv.paidRatio);
      const dueAmount = Math.max(0, Math.round((grandTotal - paidAmount) * 100) / 100);
      const status = dueAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'DUE';

      const createdInv = await prisma.invoice.create({
        data: {
          invoiceNo: inv.invoiceNo,
          customerId: customer.id,
          userId: adminUser.id,
          date: inv.date,
          subtotal: Math.round(subtotal * 100) / 100,
          discountType: 'flat',
          discountValue: discount,
          discount,
          taxableAmount: Math.round(totalTaxable * 100) / 100,
          cgst: Math.round(cgst * 100) / 100,
          sgst: Math.round(sgst * 100) / 100,
          igst: Math.round(igst * 100) / 100,
          isGstInclusive: false,
          roundOff,
          grandTotal,
          paymentMode: inv.paymentMode,
          paidAmount,
          dueAmount,
          status,
          items: { create: itemsCreate },
        },
      });

      // Update product totalSold and record stock movements (without making stock negative)
      for (const li of lineItems) {
        await prisma.product.update({
          where: { id: li.p.id },
          data: { totalSold: { increment: li.qty } },
        });
        await prisma.stockMovement.create({
          data: {
            productId: li.p.id,
            type: 'SALE',
            qty: li.qty,
            previousQty: li.p.stockQty + li.qty,
            newQty: li.p.stockQty,
            referenceId: createdInv.invoiceNo,
            notes: `Historical sale (${createdInv.invoiceNo})`,
            userId: adminUser.id,
            date: inv.date,
          },
        });
      }

      if (paidAmount > 0) {
        await prisma.payment.create({
          data: {
            invoiceId: createdInv.id,
            customerId: customer.id,
            userId: adminUser.id,
            amount: paidAmount,
            mode: inv.paymentMode === 'CREDIT' ? 'CASH' : inv.paymentMode,
            notes: 'Payment at billing',
            date: inv.date,
          },
        });
      }

      if (dueAmount > 0) {
        await prisma.customer.update({
          where: { id: customer.id },
          data: { totalDue: { increment: dueAmount } },
        });
      }
    }
  }

  // 7. Sample Order Requests from Customer Portal
  const existingReqCount = await prisma.orderRequest.count();
  if (existingReqCount === 0) {
    await prisma.orderRequest.create({
      data: {
        requestNo: 'REQ-2026-0001',
        customerId: customerMap['9820123456'].id,
        status: 'PENDING',
        address: 'Flat 302, Sector 11, Taloja Phase 1, Panvel',
        notes: 'Please confirm delivery time before sending.',
        items: {
          create: [
            { productId: productMap['LED-4002'].id, qty: 3, rate: productMap['LED-4002'].sellingPrice },
            { productId: productMap['SWI-3004'].id, qty: 1, rate: productMap['SWI-3004'].sellingPrice },
          ],
        },
      },
    });
  }

  console.log('✅ Seed completed!');
  console.log('   Admin Login   : admin@marutielectrical.in (or 8638622914) / Admin@123');
  console.log('   Staff Login   : staff@marutielectrical.in (or 9820000001) / Staff@123');
  console.log('   Customer Login: ramesh@example.com (or 9820123456) / Customer@123');
  console.log(`   Categories    : ${CATEGORIES.length}`);
  console.log(`   Products      : ${PRODUCTS.length}`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
