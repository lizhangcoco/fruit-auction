const userModel = require('./userModel');

function publicUser(user) {
  if (!user) return null;
  return {
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    companyName: user.companyName,
  };
}

function fruitApi(fruit) {
  const sellerUser = userModel.findById(String(fruit.seller));
  return {
    ...fruit,
    sellerId: fruit.seller,
    seller: sellerUser ? publicUser(sellerUser) : fruit.seller,
  };
}

function orderApi(order) {
  const buyerUser = userModel.findById(String(order.buyer));
  const sellerUser = userModel.findById(String(order.seller));
  return {
    ...order,
    buyerInfo: buyerUser ? publicUser(buyerUser) : null,
    sellerInfo: sellerUser ? publicUser(sellerUser) : null,
  };
}

function auctionApi(auction) {
  const sellerUser = userModel.findById(String(auction.seller));
  return {
    ...auction,
    sellerInfo: sellerUser ? publicUser(sellerUser) : null,
  };
}

module.exports = { publicUser, fruitApi, orderApi, auctionApi };
