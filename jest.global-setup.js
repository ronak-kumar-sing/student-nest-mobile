/**
 * Run the tests east of India. The app displays IST, and a device ahead of IST
 * is where date bugs show up (a calendar date can move to the previous day).
 */
module.exports = () => {
  process.env.TZ = 'Asia/Tokyo';
};
