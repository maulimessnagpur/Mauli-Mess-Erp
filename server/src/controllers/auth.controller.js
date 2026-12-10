import { asyncHandler } from "../utils/asyncHandler.js";
import { sendResponse } from "../utils/response.js";

export const getMe = asyncHandler(async (req, res) => {
  return sendResponse(res, 200, { user: req.user }, "Current user fetched");
});
