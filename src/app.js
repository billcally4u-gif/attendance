require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/students',    require('./routes/students'));
app.use('/api/attendance',  require('./routes/attendance'));
app.use('/api/consignment', require('./routes/consignment'));
app.use('/api/settings',    require('./routes/settings'));
app.use('/api/periods',     require('./routes/periods'));

app.get('/api/health', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
if (require.main === module) {
  app.listen(PORT, () => console.log(`서버 실행: http://localhost:${PORT}`));
}

module.exports = app;
