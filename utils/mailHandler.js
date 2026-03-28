const nodemailer = require("nodemailer");


const transporter = nodemailer.createTransport({
    host: "sandbox.smtp.mailtrap.io",
    port: 2525,
    secure: false, // Mailtrap dùng port 2525, không cần SSL
    auth: {
        user: "181bc67a567136",
        pass: "1e376f1d2c386b",
    },
});

module.exports = {
    // Hàm gửi mail linh hoạt, nhận các tham số subject/text/html
    sendMail: async ({ to, subject, text, html }) => {
        const info = await transporter.sendMail({
            from: 'admin@haha.com',
            to,
            subject,
            text,
            html,
        });
        console.log("Message sent:", info.messageId);
    }
}