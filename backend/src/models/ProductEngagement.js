import mongoose from "mongoose";

const dailyCountsSchema = new mongoose.Schema({
  impressions: Number,
  clicks: Number
}, { _id: false });

const productEngagementSchema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
  impressions: Number,
  clicks: Number,
  daily: { type: Map, of: dailyCountsSchema }
}, { versionKey: false });

export default mongoose.model("ProductEngagement", productEngagementSchema);
