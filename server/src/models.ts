import { Schema, model } from "mongoose";

export const categories = ["Sales", "Support", "General", "Complaint"] as const;
export const statuses = ["Pending", "Open", "In Progress", "Resolved"] as const;

const inquirySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    category: {
      type: String,
      enum: categories,
      required: true,
    },
    aiResponse: {
      type: String,
      required: true,
      maxlength: 5000,
    },
    status: {
      type: String,
      enum: statuses,
      default: "Pending",
      index: true,
    },
    source: {
      type: String,
      enum: ["ai", "sample"],
      default: "ai",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

inquirySchema.index({ createdAt: -1 });
inquirySchema.index({ category: 1, status: 1, createdAt: -1 });

export const Inquiry = model("Inquiry", inquirySchema);
