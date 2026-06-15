import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import './App.css';

// --- Cấu hình cố định (Đưa ra ngoài hàm App để tránh Warning ESLint) ---
const contractAddress = "0xa9B7e8cF30619d0c73991a652EA62aA78ebb8008";
const abi = [
  "function transfer(address to, uint256 amount) public returns (bool)",
  "function balanceOf(address account) public view returns (uint256)"
];

const initialContacts = [
  { name: "Tài khoản 1 (Ganache)", address: "0x32c7dC4787Fe7DbcC2713a07DAB6cfd3Eb0b7927" },
  { name: "Tài khoản 2 (Ganache)", address: "0x246AcA7a75aaE80bC30A52044E11c7aA9dBb7548" },
  { name: "Tài khoản 3 (Ganache)", address: "0x2E19807B163f202B3Cb357b4049F0215De3eE850" }
];

function App() {
  // --- Khai báo State ---
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState('0');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState({ message: '', type: '' });
  const [history, setHistory] = useState([]);

  // --- Logic xử lý Blockchain ---

  // Sử dụng useCallback để hàm này không bị tạo lại lãng phí
  const updateBalance = useCallback(async (currentAccount) => {
    try {
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const contract = new ethers.Contract(contractAddress, abi, provider);
      const bal = await contract.balanceOf(currentAccount);
      setBalance(ethers.utils.formatUnits(bal, 18));
    } catch (e) {
      console.error("Lỗi cập nhật số dư:", e);
    }
  }, []); // abi đã ở ngoài nên không cần đưa vào dependency array

  const connect = async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        setAccount(accounts[0]);
        updateBalance(accounts[0]);
      } catch (err) {
        setStatus({ message: "Từ chối kết nối ví!", type: "error" });
      }
    } else {
      alert("Vui lòng cài đặt MetaMask!");
    }
  };

  const transfer = async () => {
    if (!recipient || !amount) return setStatus({ message: "Vui lòng nhập đủ thông tin!", type: "error" });
    
    if (recipient.toLowerCase() === account.toLowerCase()) {
      return setStatus({ message: "Lỗi: Không thể tự chuyển cho chính mình!", type: "error" });
    }

    try {
      setStatus({ message: "Đang xử lý giao dịch...", type: "" });
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const signer = provider.getSigner();
      const contract = new ethers.Contract(contractAddress, abi, signer);

      const tx = await contract.transfer(recipient, ethers.utils.parseUnits(amount, 18));
      await tx.wait();

      setStatus({ message: "Thành công!", type: "success" });
      saveTransaction(recipient, amount);
      updateBalance(account);
    } catch (err) {
      setStatus({ message: "Lỗi: " + err.message, type: "error" });
    }
  };

  // --- Xử lý LocalStorage (Lịch sử) ---
  
  useEffect(() => {
    const savedHistory = JSON.parse(localStorage.getItem('nhp_history') || "[]");
    setHistory(savedHistory);

    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          updateBalance(accounts[0]);
        } else {
          window.location.reload();
        }
      });
    }
  }, [updateBalance]);

  const saveTransaction = (to, amt) => {
    const newTx = { to, amount: amt, time: new Date().toLocaleString() };
    setHistory(prevHistory => {
        const updated = [newTx, ...prevHistory].slice(0, 10);
        localStorage.setItem('nhp_history', JSON.stringify(updated));
        return updated;
    });
  };

  const clearHistory = () => {
    localStorage.removeItem('nhp_history');
    setHistory([]);
  };

  return (
    <div className="App">
      <div className="container">
        <h2>Chuyển Token NHP</h2>
        <p id="account">Ví: {account ? account : "Chưa kết nối"}</p>
        <p id="balance">Số dư: {balance} NHP</p>
        <button onClick={connect}>Kết nối MetaMask</button>
        <hr style={{ margin: '20px 0', border: '0', borderTop: '1px solid #eee' }} />
        
        <input 
          type="text" 
          placeholder="Địa chỉ người nhận" 
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
        />
        <input 
          type="number" 
          placeholder="Số lượng NHP" 
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <button onClick={transfer}>Gửi ngay</button>
        <p id="status" className={status.type}>{status.message}</p>
      </div>

      <div style={{ display: 'inline-block', verticalAlign: 'top' }}>
        <div className="container" style={{ width: '350px' }}>
          <h3>Danh bạ thụ hưởng</h3>
          <div className="list-box">
            {initialContacts
              .filter(c => c.address.toLowerCase() !== account?.toLowerCase())
              .map((c, index) => (
                <div key={index} className="item contact-item" onClick={() => { setRecipient(c.address); setStatus({message: "Đã chọn: " + c.name, type: ""}) }}>
                  <span className="name">{c.name}</span>
                  <span className="addr">{c.address}</span>
                </div>
              ))}
          </div>
        </div>
        <br />
        <div className="container" style={{ width: '350px' }}>
          <h3>Lịch sử giao dịch</h3>
          <div className="list-box">
            {history.length > 0 ? history.map((tx, index) => (
              <div key={index} className="item history-item">
                <span>Gửi <b>{tx.amount} NHP</b></span>
                <span className="addr">đến: {tx.to}</span>
                <span className="time">{tx.time}</span>
              </div>
            )) : <p style={{ color: '#999', fontSize: '0.8rem' }}>Chưa có giao dịch.</p>}
          </div>
          <button onClick={clearHistory} style={{ background: '#6c757d', marginTop: '10px', padding: '5px', fontSize: '0.7rem' }}>Xóa lịch sử</button>
        </div>
      </div>
    </div>
  );
}

export default App;