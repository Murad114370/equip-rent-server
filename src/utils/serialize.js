export const serializeEquipment = ({ _id, ...rest }) => ({
  id: _id.toString(),
  ...rest,
});

export const serializeBooking = ({ _id, ...rest }) => ({
  id: _id.toString(),
  ...rest,
});