'use strict';

const express = require('express');
const line = require('@line/bot-sdk');
const axios = require('axios');
const he = require('he');

// --- การตั้งค่า ---
// ข้อมูลจาก LINE Developers Console (ถูกต้องแล้ว)
const config = {
  channelAccessToken: '7TRoh7IvYT7bnrI7Hu15m3ZW3g3y2+/mINANPvP5fCtIPNkWNL4U0fHkal+ZdcSOnqWgYQ96E6TawOq6UgpyI9jJjIv0pfY8g00dO3rlNP06V/LACPQQmVUOPh/hjsXxfbcHwa7kvFDK8gWxXQ44hAdB04t89/1O/w1cDnyilFU=', 
  channelSecret: 'a86795eead1047c741ed4025eba0ad4f',
};
// ------------------------------

const app = express();
const client = new line.Client(config);

// Endpoint สำหรับรับ Webhook จาก LINE
app.post('/webhook', line.middleware(config), (req, res) => {
  Promise
    .all(req.body.events.map(handleEvent))
    .then((result) => res.json(result))
    .catch((err) => {
      console.error(err);
      res.status(500).end();
    });
});

// ฟังก์ชันหลักในการจัดการ Event ที่ได้รับจาก LINE
async function handleEvent(event) {
  if (event.type !== 'message' || event.message.type !== 'text') {
    return Promise.resolve(null);
  }

  const userText = event.message.text;

  try {
    // เรียกฟังก์ชันแปลภาษา (เวอร์ชันใหม่)
    const translatedText = await translateTextWithMyMemory(userText);
    
    const replyMessage = {
      type: 'text',
      text: translatedText,
    };

    return client.replyMessage(event.replyToken, replyMessage);

  } catch (error) {
    console.error('Error during translation or reply:', error);
    const errorMessage = {
      type: 'text',
      text: 'ขออภัยค่ะ เกิดข้อผิดพลาดในการแปล',
    };
    return client.replyMessage(event.replyToken, errorMessage);
  }
}

// ฟังก์ชันสำหรับเรียกใช้ MyMemory API (แทนที่ฟังก์ชันของ Google)
async function translateTextWithMyMemory(text) {
  try {
    // 1. ตรวจสอบว่าข้อความเป็นภาษาไทยหรือไม่
    // โดยการเช็คว่ามีตัวอักษรใน Unicode ช่วงภาษาไทย (U+0E00 ถึง U+0E7F) หรือไม่
    const isThai = /[\u0E00-\u0E7F]/.test(text);
    
    // 2. กำหนดคู่ภาษา
    // ถ้าเป็นภาษาไทย ให้แปลจาก ไทย (th) ไป พม่า (my)
    // ถ้าไม่ใช่ ให้แปลจาก พม่า (my) ไป ไทย (th)
    const langPair = isThai ? 'th|my' : 'my|th';
    console.log(`Translating with langpair: ${langPair}`);

    // 3. สร้าง URL สำหรับเรียก API
    const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${langPair}`;

    // 4. เรียก API และรับผลลัพธ์
    const response = await axios.get(apiUrl);
    
    const translated = response.data.responseData.translatedText;

    // MyMemory อาจจะแปลงอักขระ HTML บางตัว, เราต้องแปลงกลับ
    return he.decode(translated);

  } catch (error) {
    console.error('MyMemory API Error:', error.response ? error.response.data : error.message);
    throw new Error('Failed to translate text with MyMemory.');
  }
}

// เริ่มต้นรันเซิร์ฟเวอร์
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`listening on ${port}`);
});