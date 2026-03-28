let userModel = require('../schemas/users')
let roleModel = require('../schemas/roles')
let exceljs = require('exceljs')
let { sendMail } = require('../utils/mailHandler')

function generateRandomPassword(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}
module.exports = {
    CreateAnUser: async function (username, password, email, role, session,
        fullName, avatarUrl, status, loginCount) {
        let newItem = new userModel({
            username: username,
            password: password,
            email: email,
            fullName: fullName,
            avatarUrl: avatarUrl,
            status: status,
            role: role,
            loginCount: loginCount
        });
        await newItem.save({ session });
        return newItem;
    },
    GetAnUserByUsername: async function (username) {
        return await userModel.findOne({
            isDeleted: false,
            username: username
        })
    }, GetAnUserById: async function (id) {
        return await userModel.findOne({
            isDeleted: false,
            _id: id
        }).populate('role')
    }, GetAnUserByEmail: async function (email) {
        return await userModel.findOne({
            isDeleted: false,
            email: email
        })
    }, GetAnUserByToken: async function (token) {
        let user = await userModel.findOne({
            isDeleted: false,
            forgotPasswordToken: token
        })
        if (user.forgotPasswordTokenExp > Date.now()) {
            return user;
        }
        return false;
    },
    ImportUsers: async function (filePath) {
        let workbook = new exceljs.Workbook();
        await workbook.xlsx.readFile(filePath);
        let worksheet = workbook.worksheets[0];
        
        // Cố gắng tìm role 'user'
        let roleUser = await roleModel.findOne({ name: { $regex: /^user$/i } });
        if (!roleUser) {
            throw new Error("Không tìm thấy role 'user' trong database. Vui lòng tạo role trước khi import.");
        }

        let result = [];
        let successCount = 0;
        let errorCount = 0;

        // Giả sử row 1 là header, bắt đầu từ row 2
        for (let rowIndex = 2; rowIndex <= worksheet.rowCount; rowIndex++) {
            const row = worksheet.getRow(rowIndex);
            // Cột 1: username, Cột 2: email
            let rawUsername = row.getCell(1).value;
            let username = typeof rawUsername === 'object' && rawUsername !== null ? (rawUsername.result || rawUsername.text || rawUsername) : rawUsername;
            
            let rawEmail = row.getCell(2).value;
            let email = typeof rawEmail === 'object' && rawEmail !== null ? (rawEmail.result || rawEmail.text || rawEmail) : rawEmail;

            // Đảm bảo là dạng chuỗi
            if (username) username = String(username).trim();
            if (email) email = String(email).trim();

            if (!username || !email) {
                result.push({ row: rowIndex, status: "error", message: "Thiếu thông tin username hoặc email" });
                errorCount++;
                continue;
            }

            try {
                let existingUser = await userModel.findOne({ $or: [{ username: username }, { email: email }] });
                if (existingUser) {
                    result.push({ row: rowIndex, username, email, status: "error", message: "Username hoặc email đã tồn tại" });
                    errorCount++;
                    continue;
                }

                // Sinh mật khẩu 16 ký tự ngẫu nhiên
                const password = generateRandomPassword(16);
                
                let newUser = new userModel({
                    username: username,
                    password: password,
                    email: email,
                    role: roleUser._id
                });
                
                await newUser.save(); // pre-save hook sẽ tự hash password

                // Gửi email
                try {
                    await sendMail({
                        to: email,
                        subject: 'Thông tin tài khoản hệ thống của bạn',
                        text: `Tài khoản của bạn đã được tạo thành công!\nUsername: ${username}\nMật khẩu: ${password}`,
                        html: `<b>Tài khoản của bạn đã được tạo thành công!</b><br/>Username: <b>${username}</b><br/>Mật khẩu: <b>${password}</b>`
                    });
                } catch (mailErr) {
                    console.error('Lỗi gửi mail: ', mailErr);
                }

                result.push({ row: rowIndex, username, email, status: "success" });
                successCount++;
            } catch (error) {
                result.push({ row: rowIndex, username, email, status: "error", message: error.message });
                errorCount++;
            }
        }
        return { totalProcessed: worksheet.rowCount - 1, successCount, errorCount, details: result };
    }
}