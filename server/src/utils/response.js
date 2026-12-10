export const sendResponse = (res, statusCode, data = null, message = 'Success') => {
  return res.status(statusCode).json({
    success: statusCode >= 200 && statusCode < 300,
    data,
    message,
  });
};
