require("dotenv").config();
const express = require("express");
const connectDB = require("./src/config/db");
const tournamentRoutes = require("./src/routes/tournamentRoutes");
const errorHandler = require("./src/middleware/errorHandler");
const teamRoutes = require("./src/routes/teamRoutes");
const playerRoutes = require("./src/routes/playerRoutes");
const matchRoutes = require("./src/routes/matchRoutes");
const inningsRoutes = require("./src/routes/inningsRoutes");
const dashboardRoutes = require("./src/routes/dashboardRoutes");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());

app.get("/", (req, res) => {
    res.send("API Running");
});

app.use("/api/teams", teamRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/innings", inningsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use(errorHandler);


const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error(`Application boot sequence failed: ${error.message}`);
        process.exit(1);
    }
};

startServer();