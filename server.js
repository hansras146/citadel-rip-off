const express = require("express");
const cors = require("cors");
const axios = require("axios");

const app = express();
app.use(cors());
app.use(express.json());

const DEFAULT_WATCHLIST = [
  "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA",
  "TSLA", "META", "NFLX", "AMD", "INTC"
];

const BASE_PRICES = {
  AAPL: 227.52, MSFT: 415.30, GOOGL: 175.84, AMZN: 197.12, NVDA: 137.85,
  TSLA: 248.42, META: 605.10, NFLX: 1014.20, AMD: 161.40, INTC: 20.15,
  JPM: 252.80, BAC: 43.20, GS: 608.50, WMT: 98.75, DIS: 100.45,
  PYPL: 73.20, UBER: 84.60, SPOT: 658.20, COIN: 265.80, SQ: 68.90,
  AMZN: 197.12, BABA: 89.50, V: 310.40, MA: 522.80, XOM: 112.30,
};

const COMPANY_NAMES = {
  AAPL: "Apple Inc.", MSFT: "Microsoft Corp.", GOOGL: "Alphabet Inc.",
  AMZN: "Amazon.com Inc.", NVDA: "NVIDIA Corp.", TSLA: "Tesla Inc.",
  META: "Meta Platforms Inc.", NFLX: "Netflix Inc.", AMD: "Advanced Micro Devices",
  INTC: "Intel Corp.", JPM: "JPMorgan Chase", BAC: "Bank of America",
  GS: "Goldman Sachs", WMT: "Walmart Inc.", DIS: "Walt Disney Co.",
  PYPL: "PayPal Holdings", UBER: "Uber Technologies", SPOT: "Spotify Technology",
  COIN: "Coinbase Global", SQ: "Block Inc.", V: "Visa Inc.",
  MA: "Mastercard Inc.", XOM: "ExxonMobil Corp.", BABA: "Alibaba Group",
};

const marketState = {};

function getSimulatedQuote(symbol) {
  const base = BASE_PRICES[symbol] || (50 + Math.random() * 300);
  if (!marketState[symbol]) {
    const prevClose = base * (1 + (Math.random() - 0.5) * 0.06);
    marketState[symbol] = { price: prevClose, prevClose, lastUpdate: 0 };
  }
  const state = marketState[symbol];
  const now = Date.now();
  if (now - state.lastUpdate > 2000) {
    const drift = (Math.random() - 0.49) * 0.004;
    state.price = Math.max(state.price * (1 + drift), 0.01);
    state.lastUpdate = now;
  }
  const change = state.price - state.prevClose;
  const changePct = (change / state.prevClose) * 100;
  const spread = state.price * 0.015;
  return {
    symbol,
    name: COMPANY_NAMES[symbol] || `${symbol} Corp.`,
    price: parseFloat(state.price.toFixed(2)),
    change: parseFloat(change.toFixed(2)),
    changePct: parseFloat(changePct.toFixed(4)),
    volume: Math.floor(500000 + Math.random() * 80000000),
    marketCap: Math.floor(state.price * (5e8 + Math.random() * 2e12)),
    dayHigh: parseFloat((state.price + spread * Math.random()).toFixed(2)),
    dayLow: parseFloat((state.price - spread * Math.random()).toFixed(2)),
    week52High: parseFloat((base * 1.45).toFixed(2)),
    week52Low: parseFloat((base * 0.60).toFixed(2)),
    simulated: true,
  };
}

async function fetchQuotes(symbols) {
  try {
    const symbolStr = symbols.join(",");
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbolStr}&fields=symbol,shortName,regularMarketPrice,regularMarketChange,regularMarketChangePercent,regularMarketVolume,marketCap,regularMarketDayHigh,regularMarketDayLow,fiftyTwoWeekHigh,fiftyTwoWeekLow`;
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "Accept": "application/json",
    };
    const response = await axios.get(url, { headers, timeout: 8000 });
    const results = response.data?.quoteResponse?.result || [];
    if (results.length > 0) {
      return results.map((q) => ({
        symbol: q.symbol,
        name: q.shortName || q.symbol,
        price: q.regularMarketPrice ?? null,
        change: q.regularMarketChange ?? null,
        changePct: q.regularMarketChangePercent ?? null,
        volume: q.regularMarketVolume ?? null,
        marketCap: q.marketCap ?? null,
        dayHigh: q.regularMarketDayHigh ?? null,
        dayLow: q.regularMarketDayLow ?? null,
        week52High: q.fiftyTwoWeekHigh ?? null,
        week52Low: q.fiftyTwoWeekLow ?? null,
        simulated: false,
      }));
    }
  } catch (e) {
    console.warn("Yahoo Finance unavailable, using simulation:", e.message);
  }
  return symbols.map(getSimulatedQuote);
}

app.get("/api/quotes", async (req, res) => {
  const symbols = req.query.symbols
    ? req.query.symbols.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean)
    : DEFAULT_WATCHLIST;
  try {
    const quotes = await fetchQuotes(symbols);
    res.json({ quotes, timestamp: new Date().toISOString() });
  } catch (err) {
    res.json({ quotes: symbols.map(getSimulatedQuote), timestamp: new Date().toISOString() });
  }
});

app.get("/api/default-symbols", (req, res) => {
  res.json({ symbols: DEFAULT_WATCHLIST });
});

app.get("/api/search", async (req, res) => {
  try {
    const query = (req.query.q || "").toUpperCase();
    if (!query) return res.status(400).json({ error: "Missing query" });
    const allSymbols = Object.keys(COMPANY_NAMES);
    const results = allSymbols
      .filter((s) => s.includes(query) || COMPANY_NAMES[s].toUpperCase().includes(query))
      .slice(0, 6)
      .map((s) => ({ symbol: s, name: COMPANY_NAMES[s], type: "EQUITY" }));
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`StockWatch API running on http://localhost:${PORT}`);
});
