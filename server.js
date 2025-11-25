
const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Фиксиран списък с участници
const participants = ["Ана-Мария", "Хела", "Симона", "Гергана", "Йоана", "Анелия", "Цветелина", "Константин", "Валери", "Никола"];

// Файл, в който пазим състоянието (кой на кого се е паднал)
const STATE_FILE = path.join(__dirname, 'state.json');

let state = {
  assignments: {},        // { giverName: receiverName }
  takenRecipients: []       // [ receiverName, ... ]
};

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state = parsed;
      }
    } catch (e) {
      console.error('Грешка при зареждане на state.json:', e);
    }
  }
}

function saveState() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (e) {
    console.error('Грешка при запис в state.json:', e);
  }
}

loadState();

// Връща списъка с всички имена
app.get('/api/names', (req, res) => {
  res.json({ participants });
});

// Статус – колко имена са останали свободни като получатели
app.get('/api/status', (req, res) => {
  const remaining = participants.filter(p => !state.takenRecipients.includes(p));
  res.json({
    totalParticipants: participants.length,
    assignedCount: Object.keys(state.assignments).length,
    remainingRecipients: remaining
  });
});

// Основно теглене
app.post('/api/draw', (req, res) => {
  const name = (req.body.name || '').trim();

  if (!name) {
    return res.status(400).json({ error: 'Липсва име.' });
  }

  if (!participants.includes(name)) {
    return res.status(400).json({ error: 'Това име не е в списъка с участници.' });
  }

  // Проверка дали вече е теглил
  if (state.assignments[name]) {
    return res.status(400).json({
      error: 'Вече си теглил Secret Santa. Това име вече има човек.'
    });
  }

  // Свободни получатели, различни от самия човек
  const freeRecipients = participants.filter(p =>
    p !== name && !state.takenRecipients.includes(p)
  );

  if (freeRecipients.length === 0) {
    return res.status(400).json({
      error: 'Няма свободни хора, които да ти се паднат. Свържи се с организатора.'
    });
  }

  // Случаен избор от свободните получатели
  const randomIndex = Math.floor(Math.random() * freeRecipients.length);
  const receiver = freeRecipients[randomIndex];

  state.assignments[name] = receiver;
  state.takenRecipients.push(receiver);
  saveState();

  res.json({
    receiver
  });
});

// Малък helper за гледане на текущото разпределение (по желание може да се махне)
app.get('/api/debug-assignments', (req, res) => {
  res.json(state.assignments);
});

app.listen(PORT, () => {
  console.log(`Secret Santa server listening on port ${PORT}`);
});
