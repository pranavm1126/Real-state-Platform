import mongoose from 'mongoose'
const { Schema, model } = mongoose
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true })
const user = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true, select: false },
    version: { type: Number, default: 0 },
    resetHash: { type: String, select: false },
    resetUntil: { type: Date, select: false },
  },
  { timestamps: true },
)
const property = new Schema(
  {
    owner: ref('User'),
    title: String,
    city: String,
    locality: String,
    purpose: { type: String, enum: ['buy', 'rent'] },
    type: String,
    area: Number,
    price: Number,
    beds: Number,
    baths: Number,
    description: String,
    images: [{ _id: false, url: String, fileId: String }],
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true },
)
property.index({ purpose: 1, deleted: 1, createdAt: -1 })
property.index({ owner: 1, deleted: 1 })
const appointment = new Schema(
  {
    property: ref('Property'),
    visitor: { type: Schema.Types.ObjectId, ref: 'User' },
    name: String,
    email: String,
    phone: String,
    at: Date,
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
)
appointment.index(
  { property: 1, at: 1 },
  { unique: true, partialFilterExpression: { active: true } },
)
export const User = model('User', user)
export const Property = model('Property', property)
export const Appointment = model('Appointment', appointment)
