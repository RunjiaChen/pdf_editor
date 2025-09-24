import AppRoueeeter from "./router/AppRoueeeter.tsx";

import "./App.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";

const queryClient = new QueryClient();


function App() {
  return (
    <BrowserRouter>
        {/* layout global */}
        <div>

          {/* Routers */}
          <main>
            <QueryClientProvider client={queryClient}>
              <AppRoueeeter />
            </QueryClientProvider>
          </main>
          

        </div>
    </BrowserRouter>
  );
}

export default App;
