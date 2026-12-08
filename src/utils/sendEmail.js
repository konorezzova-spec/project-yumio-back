import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

export const sendEmail = async (options) => {
  return await transporter.sendMail(options);
};

//перевірка SMTP (тимчасове тестування)
// export const verifyEmailConnection = async () => {
//   try {
//     await transporter.verify();
//     console.log('SMTP connection established successfully');

//     const info = await sendEmail({
//       from: process.env.SMTP_FROM,
//       to: 'konorezzova@gmail.com',
//       subject: 'Yumio SMTP test',
//       text: 'SMTP connection is working!',
//     });

//     console.log('Email sent:', info);
//   } catch (error) {
//     console.error('SMTP error:', {
//       message: error.message,
//       code: error.code,
//       response: error.response,
//       responseCode: error.responseCode,
//     });
//   }
// };
