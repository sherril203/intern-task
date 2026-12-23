
const nodemailer = require('nodemailer');
require('dotenv').config();

const mail = process.env.Mail;
const pass = process.env.pass;

const transport = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: mail,
        pass: pass
    }
});
transport.verify((error, success) => {
    if (error) {
        console.error("Mail transporter error:", error);
    } else {
        console.log("Mail server is ready:", success);
    }
});

const sendmailer = async (to, subject, data) => {
    try {
        const mailoptions = {
            from: mail,
            to,
            subject,
            text: `New Customer Feedback\n\n${JSON.stringify(data, null, 2)}`
        };

        const info = await transport.sendMail(mailoptions);

        console.log("Feedback email sent:", info.response);
        return info;

    } catch (err) {
        console.error("Feedback email error:", err);
        throw err;
    }
};


const ConfirmationMail = async (to, subject, data, name) => {
    try {

        const mailOptions = {
            from: mail,
            to,
            subject,

            text: "Thank you for your purchase. Your product will be delivered soon.",

            html: `
                <div style="font-family: sans-serif; padding: 15px; line-height: 1.6;">

                    <h2 style="color: #2563EB;">
                        Thank you for your purchase, ${name}!
                    </h2>
                    <p>Your order has been confirmed. Here are your product details:</p>
                    <h3>Product Details</h3>
                    <p><strong>Product Name:</strong> ${data.product_title || "N/A"}</p>
                    <p><strong>Category:</strong> ${data.category || "N/A"}</p>
                    <p><strong>Brand:</strong> ${data.brand || "N/A"}</p>
                    <p><strong>Price:</strong> ₹${data.price || 0}</p>
                    <p><strong>Original Price:</strong> ₹${data.original_price || "N/A"}</p>
                    <p><strong>Quantity:</strong> ${data.quantity || 1}</p>
                    <p><strong>Stock Status:</strong> ${data.status || "N/A"}</p>
                    <hr>
                    <h3>Order Information</h3>
                    <p><strong>Payment Mode:</strong> ${data.payment_mode || "N/A"}</p>
                    <p><strong>Customer Name:</strong> ${name}</p>
                    <p><strong>Mobile No:</strong> ${data.mobile_no || "N/A"}</p>
                    <p><strong>Delivery Address:</strong> ${data.address || "N/A"}</p>
                    <br>
                    <p>We'll process and ship your order shortly.</p>
                    <p style="color: #555;">- ProductWorld</p>
                </div>
            `
        };

        const info = await transport.sendMail(mailOptions);

        console.log("Confirmation email sent:", info.response);

        return info;

    } catch (error) {
        console.error("Error sending confirmation email:", error);
        throw error;
    }
};

module.exports = { sendmailer, ConfirmationMail };
