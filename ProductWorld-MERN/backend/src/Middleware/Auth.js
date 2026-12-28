const jwt = require("jsonwebtoken");
require("dotenv").config();

const tokengenerator = (id, role) => {
    return jwt.sign(
        {
            id: id,
            role: role
        },
        process.env.jwt_secret,
        {
            expiresIn: "1h"
        }
    );
};

module.exports = tokengenerator;