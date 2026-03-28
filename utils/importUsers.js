// Script import user từ file Excel, tạo user và gửi email password
// Đặt file này trong thư mục utils/ của project 28032026

const xlsx = require('xlsx');
const path = require('path');
const bcrypt = require('bcryptjs');
const User = require('../schemas/users');
const mailHandler = require('./mailHandler');
const mongoose = require('mongoose');
const crypto = require('crypto');

// Đường dẫn file Excel user
const excelPath = path.join(__dirname, '../user.xlsx');

// Kết nối MongoDB (sửa lại URI cho đúng project của bạn)
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/your_db_name';

async function main() {
  await mongoose.connect(MONGO_URI);
  const workbook = xlsx.readFile(excelPath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const users = xlsx.utils.sheet_to_json(sheet);

  for (const row of users) {
    const { username, email } = row;
    if (!username || !email) continue;
    // Sinh password ngẫu nhiên 16 ký tự
    const password = crypto.randomBytes(12).toString('base64').slice(0, 16);
    const hash = await bcrypt.hash(password, 10);
    // Tạo user
    const user = new User({
      username,
      email,
      password: hash,
      role: 'user',
    });
    try {
      await user.save();
      // Gửi email password
      await mailHandler.sendMail({
        to: email,
        subject: 'Your account password',
        text: `Hello ${username},\nYour password is: ${password}`,
      });
      console.log(`Created and emailed: ${username} <${email}>`);
    } catch (err) {
      console.error(`Error for ${username}:`, err.message);
    }
  }
  await mongoose.disconnect();
}

main();
