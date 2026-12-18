const jwt = require("jsonwebtoken");
require("dotenv").config();

const jwt_secret = process.env.jwt_secret;

// Generate token
const tokengenerator = (id, role) => {
    return jwt.sign(
        {
            id: id,
            role: role
        },
        jwt_secret,
        { expiresIn: "1h" }
    );
};

module.exports = tokengenerator;