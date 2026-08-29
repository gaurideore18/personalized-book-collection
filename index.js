import "dotenv/config";
import express from "express";
import pg from "pg";
import axios from "axios";
import bodyParser from "body-parser";
const app = express();
const port = 3000;
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.set("view engine", "ejs");
const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "bookcover",
  password: process.env.DB_PASSWORD,
  port: 5432,
});
db.connect();
app.get("/", async (req, res) => {
  const allowedSortFields = ["title", "author", "rating", "read_date"];
  let sortField = req.query.sort;
  if (!allowedSortFields.includes(sortField)) {
    sortField = "title";
  }

  let searchQuery = req.query.search || '';
  let params = [];
  let query = "SELECT * FROM books";

  if (searchQuery) {
    query += " WHERE title ILIKE $1 OR author ILIKE $1 OR notes ILIKE $1";
    params.push(`%${searchQuery}%`);
  }

  query += ` ORDER BY ${sortField} ASC`;

  const r1 = await db.query(query, params);

  res.render("index", {
    books: r1.rows,
    sortField: sortField,
    searchQuery: searchQuery
  });
});

app.get("/addbook", (req, res) => {
  res.render("add")
});

app.post("/addbook", async (req, res) => {
  try {
    // 1️⃣ Fetch data from Open Library API
    const api = await axios.get(
      `https://openlibrary.org/search.json?title=${req.body.title}&author=${req.body.author}`
    );

    let isbn_no = null;
    let cover_id = null;

    if (api.data.docs && api.data.docs.length > 0) {
      const bookData = api.data.docs[0];

      // 2️⃣ Extract ISBN if available
      if (bookData.isbn && bookData.isbn.length > 0) {
        isbn_no = bookData.isbn[0];
      }

      // 3️⃣ Extract cover_i if available
      if (bookData.cover_i) {
        cover_id = bookData.cover_i;
      }

      // console.log("API result docs[0]:", bookData);
    }

    // 4️⃣ Insert into database
    await db.query(
      "INSERT INTO books (title, author, rating, notes, read_date, isbn_no, cover_i) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [
        req.body.title,
        req.body.author,
        req.body.rating,
        req.body.notes,
        req.body.read_date,
        isbn_no,
        cover_id
      ]
    );

    // 5️⃣ Redirect to home page
    res.redirect("/");
  } catch (error) {
    console.error("Error fetching ISBN or inserting:", error);
    res.status(500).send("Failed to add book");
  }
});



app.post("/delete/:id", async (req, res) => {
  try {
    const r3 = await db.query("DELETE FROM books WHERE id = $1", [req.params.id]);
    res.redirect("/");
  } catch (err) {
    console.error("Error deleting book:", err);
    res.status(500).send("Error deleting book");
  }
});
app.get("/updatebook/:id", async (req, res) => {
  const r1 = await db.query("select * from books where id=$1", [req.params.id]);
  res.render("update", {
    books: r1.rows[0],
  });
})
app.post("/updatebook/:id", async (req, res) => {
  try {
    await db.query(
      "UPDATE books SET title=$1, author=$2, rating=$3, notes=$4, read_date=$5 ,isbn_no=$6 WHERE id=$7",
      [
        req.body.title,
        req.body.author,
        req.body.rating,
        req.body.notes,
        req.body.read_date,
        req.body.isbn_no,
        req.params.id
      ]
    );
    res.redirect("/");
  } catch (err) {
    console.error("Error updating book:", err);
    res.status(500).send("Error updating book");
  }
});
app.listen(port, () => {
  console.log(`server is running at port${3000}`);

})