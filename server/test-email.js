import "dotenv/config";

async function testEmail() {
  try {
    const response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "api-key": process.env.BREVO_KEY,
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          sender: {
            name: "Bartwal Sweet Shop",
            email: process.env.BREVO_SENDER,
          },
          to: [
            {
              email: "bitukumar4220@gmail.com",
            },
          ],
          subject: "Bartwal Email Test",
          textContent: "Your Brevo email test is successful.",
        }),
      }
    );

    const data = await response.json();

    console.log("Status:", response.status);
    console.log("Response:", data);

    if (response.ok) {
      console.log("Email accepted successfully!");
    } else {
      console.log("Email sending failed!");
    }
  } catch (error) {
    console.error("Error:", error.message);
  }
}

testEmail();