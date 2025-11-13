import express, { Request, Response, NextFunction } from "express";
import multer from "multer";
import cloudinary from "../config/cloudinary";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

const handleMulterError = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    console.error('Multer error:', error);
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: "Too many files uploaded" });
    }
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: "File too large" });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ 
        error: "Unexpected field", 
        message: `Expected field name: ${error.field}`,
        receivedField: error.field
      });
    }
    return res.status(400).json({ error: error.message });
  }
  next(error);
};

router.post("/", upload.any(), handleMulterError, async (req: Request, res: Response) => {
  try {
    console.log('Files received:', req.files);
    console.log('Body received:', req.body);
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const uploadPromises = (req.files as any[]).map((file: any) => {
      console.log('Processing file:', file);
      return cloudinary.uploader.upload(file.path, {
        folder: "equipments",
        resource_type: "auto",
      });
    });

    const results = await Promise.all(uploadPromises);

    const urls = results.map((r: any) => r.secure_url);
    console.log('Uploaded URLs:', urls);
    res.json({ urls });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: "Upload failed" });
  }
});

router.post("/single", upload.single("file"), handleMulterError, async (req: Request, res: Response) => {
  try {
    console.log(req.file, 'req.file');
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: "equipments",
      resource_type: "auto",
    });

    console.log(result.secure_url, 'url');
    res.json({ url: result.secure_url });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: "Upload failed" });
  }
});

export default router;