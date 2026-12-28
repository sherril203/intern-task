
const ContactModel = require('../models/contact.model');
const { sendmailer } = require('../utils/mailservice');
// POST CONTACT
const postContact = async (req, res) => {
    try {
        const saved = new ContactModel(req.body);
        await saved.save();

        res.status(201).json({
            message: "Feedback submitted successfully",
            data: saved
        });

        setImmediate(async () => {
            try {
                console.log("MAIL_TO exists:", !!process.env.MAIL);
                console.log("MAIL_FROM:", process.env.MAIL_FROM);
                console.log("API KEY exists:", !!process.env.RESEND_API_KEY);

                const result = await sendmailer(
                    process.env.MAIL,
                    "New Customer Feedback - ProductWorld",
                    req.body
                );

                console.log("Feedback email sent:", result.id);

            } catch (error) {
                console.error("Feedback email failed:", error.message);
            }
        });

    } catch (error) {
        console.error("Contact form error:", error);

        if (!res.headersSent) {
            res.status(500).json({ message: error.message });
        }
    }
};

// GET CONTACT
const getContact = async (req, res) => {
    try {

        const display = await ContactModel.find().sort({ _id: -1 });

        res.status(200).json({
            data: display
        });

    } catch (err) {

        console.error("Error in get feedback:", err);

        res.status(500).json({
            message: "Error retrieving feedback"
        });
    }
};


// DELETE CONTACT
const deleteContact = async (req, res) => {
    try {

        const deleted = await ContactModel.findByIdAndDelete(req.params.id);

        if (!deleted) {
            return res.status(404).json({
                message: "Feedback not found"
            });
        }

        res.status(200).json({
            message: "Feedback deleted successfully"
        });

    } catch (err) {

        console.error("Error deleting feedback:", err);

        res.status(500).json({
            message: err.message
        });
    }
};


module.exports = {
    postContact,
    getContact,
    deleteContact
};
