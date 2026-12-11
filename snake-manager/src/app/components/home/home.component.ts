import { Component, OnInit } from '@angular/core';
import { environment } from '../../../environments/environment';


@Component({
  standalone: false,
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {


  public guest_username = environment.guest_username
  public guest_password = environment.guest_password
  constructor() { }

  ngOnInit(): void {
  }

}
