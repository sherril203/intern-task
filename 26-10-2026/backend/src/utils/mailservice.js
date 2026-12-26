
// const nodemailer = require("nodemailer");
// require("dotenv").config();

// const mail = process.env.Mail;
// const pass = process.env.pass;

// const transport = nodemailer.createTransport({
//     service: "gmail",
//     auth: {
//         user: mail,
//         pass: pass
//     },
//     connectionTimeout: 15000,
//     greetingTimeout: 15000,
//     socketTimeout: 20000
// });

// // Check SMTP connection
// transport.verify((error, success) => {
//     if (error) {
//         console.error("Mail transporter error:", error);
//     } else {
//         console.log("Mail server is ready:", success);
//     }
// });

// // Feedback email
// const sendmailer = async (to, subject, data) => {
//     try {
//         const mailOptions = {
//             from: mail,
//             to,
//             subject,
//             text: `
// New Customer Feedback - ProductWorld

// Name: ${data.name || "N/A"}
// Email: ${data.email || "N/A"}
// Message: ${data.message || "N/A"}
//             `
//         };

//         const info = await transport.sendMail(mailOptions);

//         console.log("Feedback email sent:", info.messageId);
//         return info;

//     } catch (error) {
//         console.error("Feedback email error:", error);
//         throw error;
//     }
// };

// // Purchase confirmation email
// const ConfirmationMail = async (to, subject, data, name) => {
//     try {
//         const mailOptions = {
//             from: mail,
//             to,
//             subject,
//             html: `
//                 <div style="font-family:Arial,sans-serif;padding:20px;line-height:1.7;">
//                     <h2 style="color:#2563EB;">
//                         Thank you for your purchase, ${name || "Customer"}!
//                     </h2>

//                     <p>Your order has been confirmed.</p>

//                     <h3>Product Details</h3>
//                     <p><strong>Product:</strong> ${data.product_title || "N/A"}</p>
//                     <p><strong>Category:</strong> ${data.category || "N/A"}</p>
//                     <p><strong>Brand:</strong> ${data.brand || "N/A"}</p>
//                     <p><strong>Price:</strong> ₹${data.price || 0}</p>
//                     <p><strong>Quantity:</strong> ${data.quantity || 1}</p>

//                     <hr>

//                     <h3>Order Information</h3>
//                     <p><strong>Order ID:</strong> ${data.orderId || "N/A"}</p>
//                     <p><strong>Payment:</strong> ${data.payment_mode || "N/A"}</p>
//                     <p><strong>Mobile:</strong> ${data.mobile_no || "N/A"}</p>
//                     <p><strong>Address:</strong> ${data.address || "N/A"}</p>

//                     <p>We will process your order shortly.</p>
//                     <p>Thank you,<br>ProductWorld</p>
//                 </div>
//             `
//         };

//         const info = await transport.sendMail(mailOptions);

//         console.log("Confirmation email sent:", info.messageId);
//         return info;

//     } catch (error) {
//         console.error("Confirmation email error:", error);
//         throw error;
//     }
// };

// module.exports = {
//     sendmailer,
//     ConfirmationMail
// };

const { Resend } = require("resend");
require("dotenv").config();

const resend = new Resend(process.env.RESEND_API_KEY);

const mail = process.env.MAIL_FROM;

// Feedback email
const sendmailer = async (to, subject, data) => {
    try {
        if (!process.env.RESEND_API_KEY) {
            throw new Error("RESEND_API_KEY is missing");
        }

        if (!mail) {
            throw new Error("MAIL_FROM is missing");
        }

        if (!to) {
            throw new Error("Receiver email is missing");
        }

        const { data: result, error } = await resend.emails.send({
            from: mail,
            to: [to],
            subject,
            text: `
New Customer Feedback - ProductWorld

Name: ${data.name || "N/A"}
Email: ${data.email || "N/A"}
Message: ${data.message || "N/A"}
            `
        });

        if (error) {
            throw new Error(error.message);
        }

        console.log("Feedback email sent:", result.id);

        return result;

    } catch (error) {
        console.error("Feedback email error:", error.message);
        throw error;
    }
};

// Purchase confirmation email
const ConfirmationMail = async (to, subject, data, name) => {
    try {
        const { data: result, error } = await resend.emails.send({
            from: mail,
            to: [to],
            subject,
            html: `
                <div style="font-family:Arial,sans-serif;padding:20px;line-height:1.7;">
                    <h2 style="color:#2563EB;">
                        Thank you for your purchase, ${name || "Customer"}!
                    </h2>

                    <p>Your order has been confirmed.</p>

                    <h3>Product Details</h3>
                    <p><strong>Product:</strong> ${data.product_title || "N/A"}</p>
                    <p><strong>Category:</strong> ${data.category || "N/A"}</p>
                    <p><strong>Brand:</strong> ${data.brand || "N/A"}</p>
                    <p><strong>Price:</strong> ₹${data.price || 0}</p>
                    <p><strong>Quantity:</strong> ${data.quantity || 1}</p>

                    <hr>

                    <h3>Order Information</h3>
                    <p><strong>Order ID:</strong> ${data.orderId || "N/A"}</p>
                    <p><strong>Payment:</strong> ${data.payment_mode || "N/A"}</p>
                    <p><strong>Mobile:</strong> ${data.mobile_no || "N/A"}</p>
                    <p><strong>Address:</strong> ${data.address || "N/A"}</p>

                    <p>We will process your order shortly.</p>
                    <p>Thank you,<br>ProductWorld</p>
                </div>
            `
        });

        if (error) {
            throw new Error(error.message);
        }

        console.log("Confirmation email sent:", result.id);
        return result;

    } catch (error) {
        console.error("Confirmation email error:", error);
        throw error;
    }
};

module.exports = {
    sendmailer,
    ConfirmationMail
};
