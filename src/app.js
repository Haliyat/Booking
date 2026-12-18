const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', require('./routes/auth.routes'));
app.use('/services', require('./routes/service.routes'));
app.use('/providers', require('./routes/provider.routes'));
app.use('/bookings', require('./routes/booking.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
