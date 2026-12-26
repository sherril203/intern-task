
const ContactModel = require('../models/contact.model');
const { sendmailer } = require('../utils/mailservice');
// POST CONTACT
const postContact = async (req, res) => {
    try {
        const saved = new ContactModel(req.body);

        await saved.save();

        // Respond immediately
        res.status(201).json({
            message: "Feedback submitted successfully",
            data: saved
        });

        // Send feedback email in background
       setImmediate(async () => {
    try {
        const adminEmail = process.env.MAIL;

        if (!adminEmail) {
            throw new Error("MAIL_TO is missing in environment variables");
        }

        console.log("Sending feedback email to:", adminEmail);

        const result = await sendmailer(
            adminEmail,
            "New Customer Feedback - ProductWorld",
            req.body
        );

        console.log("Feedback email sent successfully:", result.id);

    } catch (error) {
        console.error("Feedback email failed:", error.message);
    }
});

    } catch (error) {
        console.error("Contact form error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                message: error.message
            });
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
