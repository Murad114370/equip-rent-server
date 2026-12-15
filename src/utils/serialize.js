export const serializeEquipment = ({ _id, ...rest }) => ({
  id: _id.toString(),
  ...rest,
});