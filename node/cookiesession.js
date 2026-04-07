const express = require("express");
const session = require("express-session");

const app = express();

// Session setup
app.use(session({
    secret: "abc",
    resave: false,
    saveUninitialized: true
}));

// Set both cookie and session
app.get("/", (req, res) => {
    // Cookie
    res.cookie("user", "Siri");

    // Session
    req.session.user = "Siri";

    res.send("Cookie and Session set");
});

// Get both cookie and session
app.get("/get", (req, res) => {
    let cookieData = req.headers.cookie;   // get cookie
    let sessionData = req.session.user;    // get session

    res.send("Cookie: " + cookieData + " | Session: " + sessionData);
});

app.listen(3000, () => {
    console.log("Server running on port 3000");
});


