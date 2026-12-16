const { getDb } = require('../db');

function parseBids(value) {
  try {
    return JSON.parse(value) || [];
  } catch (e) {
    return [];
  }
}

function mapAuction(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    category: row.category,
    seller: row.seller,
    startPrice: row.start_price,
    currentPrice: row.current_price,
    bidIncrement: row.bid_increment,
    totalQuantity: row.total_quantity,
    unit: row.unit,
    endTime: row.end_time,
    status: row.status,
    bids: parseBids(row.bids),
    bidCount: row.bid_count,
    winner: row.winner,
    winnerName: row.winner_name,
    createdAt: row.created_at,
  };
}

function all() {
  return getDb().prepare('SELECT * FROM auctions ORDER BY rowid').all().map(mapAuction);
}

function findById(id) {
  return mapAuction(getDb().prepare('SELECT * FROM auctions WHERE id = ?').get(String(id)));
}

function create(auction) {
  getDb().prepare(`
    INSERT INTO auctions (id, name, description, image, category, seller, start_price, current_price, bid_increment, total_quantity, unit, end_time, status, bids, bid_count, winner, winner_name, created_at)
    VALUES (@id, @name, @description, @image, @category, @seller, @start_price, @current_price, @bid_increment, @total_quantity, @unit, @end_time, @status, @bids, @bid_count, @winner, @winner_name, @created_at)
  `).run({
    id: auction._id,
    name: auction.name,
    description: auction.description || '',
    image: auction.image || '',
    category: auction.category || '',
    seller: auction.seller || '',
    start_price: auction.startPrice,
    current_price: auction.currentPrice,
    bid_increment: auction.bidIncrement,
    total_quantity: auction.totalQuantity,
    unit: auction.unit || '',
    end_time: auction.endTime,
    status: auction.status || 'active',
    bids: JSON.stringify(auction.bids || []),
    bid_count: auction.bidCount || 0,
    winner: auction.winner || null,
    winner_name: auction.winnerName || null,
    created_at: auction.createdAt,
  });
  return findById(auction._id);
}

function addBid(id, bid, amount) {
  const auction = findById(id);
  if (!auction) return null;
  const bids = [...auction.bids, bid];
  getDb().prepare('UPDATE auctions SET bids = ?, current_price = ?, bid_count = ? WHERE id = ?')
    .run(JSON.stringify(bids), amount, bids.length, String(id));
  return findById(id);
}

function setStatus(id, status, winner, winnerName) {
  getDb().prepare('UPDATE auctions SET status = ?, winner = ?, winner_name = ? WHERE id = ?')
    .run(status, winner || null, winnerName || null, String(id));
  return findById(id);
}

// 检查并更新已结束的竞价
function closeExpired() {
  const now = new Date();
  const active = getDb().prepare("SELECT * FROM auctions WHERE status = 'active'").all().map(mapAuction);
  for (const auction of active) {
    if (new Date(auction.endTime) <= now) {
      const lastBid = auction.bids.length > 0 ? auction.bids[auction.bids.length - 1] : null;
      setStatus(auction._id, 'ended', lastBid ? lastBid.bidder : null, lastBid ? lastBid.bidderName : null);
    }
  }
}

module.exports = { all, findById, create, addBid, setStatus, closeExpired };
