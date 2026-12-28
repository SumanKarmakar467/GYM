import { localDate } from "../validators/input.js";
export const handle = (action) => async (req, res, next) => {
  try {
    req.today = localDate(req.gym?.timezone);
    res.json(await action(req));
  } catch (e) {
    next(e);
  }
};
