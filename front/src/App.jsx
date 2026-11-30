import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/layout/Layout";
import Home from "./pages/Home";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* tout les pages qu'on veut afficher */}
        <Route element={<Layout></Layout>}>
          <Route path="/" element={<Home></Home>}></Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
