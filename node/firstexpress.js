var express = require("express");
var app = express();
app.get("/admin/:id",function(req, res){
    let id = req.params.id;
    res.send("Welcome to exoress js"+id);
})
app.listen(4000);
console.log("server is running");