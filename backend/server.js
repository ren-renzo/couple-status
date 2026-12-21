//API FRAMEWORK
const express = require('express');
//CROSS ORIGIN RESOURCE SHARING
const cors = require('cors');
//ENVIRONMENT VARIABLES
require('dotenv').config();

const logger = require('./src/modules/authentication/middleware/logger.js');
const { notFound, errorHandler } = require('./src/modules/authentication/middleware/errorHandler.js');

//ROUTES
const routes = require('./routes/index.js');

//ALLOWED WEB ORIGINS
const allowedOrigins = [
  'http://localhost:8080',
  'http://localhost:8081',
  'http://127.0.0.1:8080',
  'http://127.0.0.1:8081',
  ...(process.env.CORS_ALLOWED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
];

const corsOptions = {
  origin: function (origin, callback) {
    // Native apps and Thunder Client send no origin
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(Object.assign(new Error('Not allowed by CORS.'), { status: 403 }));
    }
  },
  credentials: true,
};

//UTILIZATION OF EXPRESS
const app = express();
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(logger);

//USE ROUTES
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});
