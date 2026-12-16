import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { INQUIRY_CATEGORIES, INQUIRY_STATUSES } from "@/lib/constants";
const schema = new Schema({ customerMessage: { type: String, required: true, trim: true, maxlength: 3000 }, aiResponse: { type: String, required: true, trim: true, maxlength: 2000 }, category: { type: String, enum: INQUIRY_CATEGORIES, required: true, index: true }, status: { type: String, enum: INQUIRY_STATUSES, default: "Pending", index: true }, isSampleData: { type: Boolean, default: false, index: true } }, { timestamps: true });
schema.index({ createdAt: -1 });
export type InquiryDocument = InferSchemaType<typeof schema>;
const Inquiry = (mongoose.models.Inquiry as Model<InquiryDocument>) || mongoose.model<InquiryDocument>("Inquiry", schema);
export default Inquiry;
