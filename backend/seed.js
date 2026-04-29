const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'transactions.db'));

const merchants = [
  'Amazon', 'Tesco', 'Sainsburys', 'HSBC Transfer', 'PayPal',
  'Netflix', 'Uber', 'Deliveroo', 'Apple', 'Google',
  'Marks & Spencer', 'John Lewis', 'Vodafone', 'British Gas', 'Shell'
];

const categories = [
  'Shopping', 'Groceries', 'Transfer', 'Entertainment',
  'Transport', 'Food & Drink', 'Technology', 'Utilities', 'Fuel'
];

const statuses = ['Pending', 'Completed', 'Failed', 'Flagged', 'Under Review'];
const currencies = ['GBP', 'USD', 'EUR'];
const countries = ['UK', 'US', 'DE', 'FR', 'ES'];

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function randomDate() {
  const start = new Date('2024-01-01');
  const end = new Date('2025-04-01');
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return d.toISOString().split('T')[0];
}

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const insert = db.prepare(`
  INSERT INTO transactions 
  (date, merchant, amount, category, status, account_id, currency, country, flagged)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertMany = db.transaction(() => {
  for (let i = 0; i < 5000; i++) {
    const amount = parseFloat(randomBetween(1, 15000).toFixed(2));
    const flagged = amount > 10000 ? 1 : Math.random() > 0.95 ? 1 : 0;
    const status = flagged ? 'Flagged' : randomItem(statuses);

    insert.run(
      randomDate(),
      randomItem(merchants),
      amount,
      randomItem(categories),
      status,
      `ACC-${String(Math.floor(randomBetween(1000, 9999))).padStart(5, '0')}`,
      randomItem(currencies),
      randomItem(countries),
      flagged
    );
  }
});

const existing = db.prepare('SELECT COUNT(*) as count FROM transactions').get();
if (false)  {
  console.log(`Database already has ${existing.count} records. Skipping seed.`);
} else {
  insertMany();
  console.log('Seeded 5,000 transactions successfully.');
}

db.close();